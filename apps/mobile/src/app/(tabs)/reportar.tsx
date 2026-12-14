import {useCallback,useRef,useState} from "react";
import {Alert,Pressable,Text,TextInput,View} from "react-native";
import {router,useFocusEffect} from "expo-router";
import {randomUUID} from "expo-crypto";
import * as Picker from "expo-image-picker";
import {SaveFormat,ImageManipulator} from "expo-image-manipulator";
import {File} from "expo-file-system";
import {Image} from "expo-image";
import {byId,channel} from "@miracalle/contracts/places.ts";
import {categories,safety,advice,aiConsent,publicConsent,termsConsent,validateReport, type Category,type Receipt} from "@miracalle/contracts/reports.ts";
import {api,load,localReport,save,community,storeReport,today,type Local} from "@/data";
import {PlacePicker} from "@/picker";
import {Button,Chip,Icon,Page,Row,Source,c,s} from "@/ui";

function draft():Local {return {id:randomUUID(),area:"",topic:"bache",street:"",summary:"",observed:today()};}
export default function Report(){
  const [item,setItem]=useState(draft);
  const [checks,setChecks]=useState([false,false,false]);
  const [busy,setBusy]=useState(false);
  const [online,setOnline]=useState(false);
  const [preview,setPreview]=useState(false);
  const sending=useRef(false);
  const place=byId.get(item.area);
  const contact=place&&channel(place,item.topic);
  useFocusEffect(useCallback(()=>{
    const from=load("report-from","");
    const id=load("edit-id","");
    if(id){
      const edit=localReport(id);
      if(edit){setItem(edit);setPreview(!!edit.pending);setChecks([false,false,false]);}
      save("edit-id","");
    }else if(from){
      setItem(old=>old.pending||old.street||old.summary||old.photo?old:{...old,area:from});
      save("report-from","");
    }
    let active=true;
    if(community)api<{accepting:boolean}>("estado").then(result=>{if(active)setOnline(result.accepting);}).catch(()=>{if(active)setOnline(false);});
    return ()=>{active=false;};
  },[]));
  function change(next:Partial<Local>){
    setChecks([false,false,false]);
    setItem(old=>({...old,...next}));
  }
  function finish(){
    setItem(draft());setPreview(false);setChecks([false,false,false]);
    router.navigate("/actividad");
  }
  async function photo(camera:boolean){
    setBusy(true);
    try{
      if(camera&&!(await Picker.requestCameraPermissionsAsync()).granted){
        Alert.alert("Cámara sin permiso","Puedes elegir una foto o continuar sin imagen.");return;
      }
      const result=await (camera?Picker.launchCameraAsync:Picker.launchImageLibraryAsync)({mediaTypes:["images"],exif:false,quality:1});
      if(result.canceled) return;
      const {uri,width,height}=result.assets[0];
      const context=ImageManipulator.manipulate(uri);
      if(Math.max(width,height)>1280) context.resize(width>=height?{width:1280}:{height:1280});
      const image=await context.renderAsync();
      const copy=await image.saveAsync({format:SaveFormat.JPEG,compress:.78,base64:true});
      new File(copy.uri).delete();
      if(!copy.base64||copy.base64.length>1_500_000||Math.min(copy.width,copy.height)<100) throw new Error();
      change({photo:copy.base64});
    }catch{Alert.alert("No pudimos preparar la foto","Prueba otra imagen o continúa sin foto.");}
    finally{setBusy(false);}
  }
  function startReview(){
    const error=validateReport(item);
    if(error) return Alert.alert("Revisa el reporte",error);
    setPreview(true);
  }
  async function submit(){
    if(sending.current||!checks.every(Boolean)||!online) return;
    sending.current=true;
    setBusy(true);
    const pending={...item,pending:true};
    try {
      storeReport(pending);
      setItem(pending);
      const {area,topic,summary,street,observed,id,photo}=item;
      const receipt=await api<Receipt>("reportes","POST",{area,topic,summary,street,observed,id,photo,ai:true,publish:true,terms:true});
      storeReport({...item,receipt,pending:receipt.status==="reviewing"});
      finish();
    }catch(e){
      Alert.alert("No confirmamos el envío",e instanceof Error&&e.message!=="Network request failed"?e.message:"Revisa tu conexión y vuelve a intentar con este mismo reporte.");
    }finally{setBusy(false);sending.current=false;}
  }
  function keep(){
    try{storeReport(item);finish();}catch{Alert.alert("No se pudo guardar","Comprueba que tienes espacio disponible.");}
  }
  return <Page key={preview?"preview":"edit"} title={preview?"Vista previa":"Reportar"} testID={preview?"review":"compose"}>
    {!preview&&<View style={s.group}>{!online&&<Text style={s.note}>Prepara un borrador privado y busca el canal oficial de tu ciudad. El contenido se queda en tu dispositivo.</Text>}<Text style={[s.note,{color:c.red}]}>{safety}</Text></View>}
    {preview?<View style={s.card}>
      <Text style={s.tag}>{item.observed} · {place?.name}</Text>
      <Text style={s.h2}>{categories[item.topic]} en {item.street}</Text><Text style={s.body}>{item.summary}</Text>
    </View>:<View style={s.group}>
      <Text style={s.label}>¿Qué viste?</Text>
      <View style={s.wrap}>{(Object.keys(categories) as Category[]).map(key=><Chip key={key} label={categories[key]} selected={key===item.topic} onPress={()=>change({topic:key})}/>)}</View>
      <Text style={s.note}>{advice}</Text>
    </View>}
    {item.photo&&<View style={s.group}>
      <Image source={{uri:"data:image/jpeg;base64,"+item.photo}} cachePolicy="none" contentFit="contain" style={{height:220,width:"100%",backgroundColor:c.white,borderRadius:16}} accessibilityLabel="Foto del reporte"/>
      {!preview&&<Button label="Quitar foto" kind="plain" onPress={()=>change({photo:undefined})}/>}
    </View>}
    {preview&&online?<View style={s.section}>
      <Text style={s.body}>Miracalle revisa el material con inteligencia artificial. Una aprobación publica esta ficha y la foto. No es un envío al gobierno.</Text>
      <Text style={s.note}>OpenAI puede conservar registros para prevenir abusos hasta 30 días, con excepciones. Puedes retirar tu publicación desde Actividad.</Text>
      <Row label="Términos y privacidad" icon="shield" onPress={()=>router.push("/acerca")}/>
      {[aiConsent,publicConsent,termsConsent].map((text,i)=><Pressable key={i} accessibilityRole="checkbox" accessibilityState={{checked:checks[i]}}
        testID={"consent-"+i} onPress={()=>setChecks(old=>old.map((v,j)=>i===j?!v:v))} style={[s.row,{alignItems:"flex-start"}]}>
        <View style={{width:26,height:26,backgroundColor:checks[i]?c.blue:c.white,borderWidth:1,borderColor:c.blue,borderRadius:7}}>
          {checks[i]&&<Icon name="check" color={c.white}/>}</View><Text style={[s.body,s.grow]}>{text}</Text>
      </Pressable>)}
      <Button label={busy?"Enviando…":item.pending?"Reintentar el envío":"Enviar a revisión"} onPress={submit} disabled={busy||!checks.every(Boolean)}/>
      {!item.pending&&<Button label="Volver a editar" kind="light" onPress={()=>setPreview(false)} disabled={busy}/>}
    </View>:preview?<View style={s.group}><Text style={s.body}>Guarda el borrador para compartir el texto desde Actividad. Para solicitar atención municipal, usa el canal oficial de la zona.</Text>
      {!item.pending&&<Button label="Volver a editar" kind="light" onPress={()=>setPreview(false)}/>}</View>:<>
      {!item.photo&&<View style={s.row}>
        <Button style={s.grow} label="Cámara" icon="camera" onPress={()=>void photo(true)} disabled={busy}/>
        <Button style={s.grow} label="Galería" icon="image" kind="light" onPress={()=>void photo(false)} disabled={busy}/>
      </View>}
      <View style={s.group}>
        <PlacePicker label="Ciudad o alcaldía" value={place?.name} choose={area=>change({area})} testID="report-city"/>
        <Text style={s.label}>Calle y cruce público</Text>
        <TextInput autoCorrect={false} returnKeyType="done" testID="street" accessibilityLabel="Calle y cruce público" style={s.field} placeholder="Sin número de casa" placeholderTextColor={c.muted} value={item.street} maxLength={90} onChangeText={street=>change({street})}/>
        <Text style={s.label}>¿Qué sucede?</Text>
        <TextInput multiline autoCorrect={false} testID="summary" accessibilityLabel="Descripción" textAlignVertical="top" style={[s.field,{minHeight:104}]} placeholder="Describe lo que observaste" placeholderTextColor={c.muted} value={item.summary} maxLength={500} onChangeText={summary=>change({summary})}/>
        <Text style={s.label}>Fecha de observación</Text>
        <TextInput autoCorrect={false} testID="observed" accessibilityLabel="Fecha de observación" style={s.field} placeholder="AAAA-MM-DD" placeholderTextColor={c.muted} value={item.observed} maxLength={10} onChangeText={observed=>change({observed})}/>
      </View>
      <Button label="Revisar mi reporte" testID="preview" icon="arrow" onPress={startReview} disabled={busy}/>
    </>}
    <View style={s.group}>
      <Button label={item.pending?"Volver a Actividad":"Guardar borrador privado"} testID="draft-save" kind="light" icon="save" onPress={keep} disabled={busy||(!item.photo&&!item.area&&!item.street&&!item.summary)}/>
      <Text style={s.note}>Los borradores quedan en este dispositivo. No se envían al municipio.</Text>
    </View>
    {contact&&<View style={s.card}><Text style={s.label}>Canal oficial de {contact.name}</Text><Text style={s.body}>{contact.text}</Text><Source url={contact.url} title={contact.title}/></View>}
    <Row label="Ver canales oficiales" icon="book" onPress={()=>router.push("/guias")}/>
  </Page>;
}
