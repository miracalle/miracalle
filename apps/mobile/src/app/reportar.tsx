import {useEffect,useRef,useState} from "react";
import {Alert,Keyboard,KeyboardAvoidingView,Platform,Pressable,ScrollView,Switch,Text,TextInput,View} from "react-native";
import {router,useLocalSearchParams,usePreventRemove} from "expo-router";
import {Stack} from "expo-router/stack";
import {randomUUID} from "expo-crypto";
import * as Picker from "expo-image-picker";
import {SaveFormat,ImageManipulator} from "expo-image-manipulator";
import {File} from "expo-file-system";
import {Image} from "expo-image";
import DateTimePicker from "@react-native-community/datetimepicker";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {placeFor} from "@miracalle/contracts/places.ts";
import {approximate,center,cities,codeAt,reportAreaId,type Camera} from "@miracalle/contracts/streets.ts";
import {categories,aiConsent,publicConsent,termsConsent,validateReport,uuid,type Category} from "@miracalle/contracts/reports.ts";
import {draftLocation,DraftError,forReview,readReceipt} from "@miracalle/contracts/drafts.ts";
import {api,localReport,community,storeReport,today,reportCamera,clearReportCamera,type Local} from "@/data";
import {atlas,referenceAt,StreetLayer} from "@/street-layer";
import {StreetSearch} from "@/street-search";
import {PlacePicker} from "@/picker";
import {Button,Circle,Icon,Select,c,s} from "@/ui";

const keys=Object.keys(categories) as Category[];
const permissions=[aiConsent,publicConsent,termsConsent];
const dayString=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
function cameraFor(area:string){
  if(area==="toluca")return cities[2];
  if(area==="chalco")return cities[1];
  const code=placeFor(area)?.district;
  return code?atlas.zones.find(z=>z.code===code):undefined;
}
function initial(id="",area="",topic=""){
  const found=uuid.test(id)?localReport(id):undefined;
  const camera=reportCamera();
  const edit=found&&(!found.receipt||found.pending)?found:undefined;
  const item:Local=edit??{id:randomUUID(),area:placeFor(area)?area:"",topic:Object.hasOwn(categories,topic)?topic as Category:"bache",street:"",summary:"",observed:today()};
  const focus=item.pin??camera??cameraFor(item.area)??center;
  return {item,editing:!!edit,map:{x:focus.x,y:focus.y,scale:Math.max(2.5,camera?.scale??0)}};
}
export default function Report(){
  const {edit,area,topic}=useLocalSearchParams<{edit?:string;area?:string;topic?:string}>();
  const [start]=useState(()=>initial(edit,area,topic));
  const [item,setItem]=useState(start.item);
  const [cam,setCam]=useState<Camera>(start.map);
  const [frame,setFrame]=useState({width:0,height:0});
  const [checks,setChecks]=useState([false,false,false]);
  const [busy,setBusy]=useState(false);
  const [online,setOnline]=useState(false);
  const [preview,setPreview]=useState(!!item.pending);
  const [error,setError]=useState("");
  const [changed,setChanged]=useState(false);
  const [pickDate,setPickDate]=useState(false);
  const [lastPin,setLastPin]=useState(false);
  const sending=useRef(false);
  const insets=useSafeAreaInsets();
  const scroll=useRef<React.ComponentRef<typeof ScrollView>>(null);
  const place=placeFor(item.area);
  const showMap=!place||!!item.pin||!!cameraFor(place.id);
  const previewPin=item.pin&&online?approximate(item.pin):item.pin;
  const fieldsY=useRef(0);
  const editingText=useRef(false);
  function revealFields(){
    if(editingText.current)scroll.current?.scrollTo({y:Math.max(0,fieldsY.current-112),animated:true});
  }
  const focusText=()=>{
    editingText.current=true;
    if(Keyboard.isVisible())revealFields();
  };
  const blurText=()=>{editingText.current=false;};
  useEffect(()=>{
    const sub=Keyboard.addListener("keyboardDidShow",revealFields);
    return ()=>sub.remove();
  },[]);
  const date=new Date(item.observed+"T12:00:00");
  const disablePrevention=usePreventRemove(changed||busy,({repeat})=>{
    if(busy)return;
    Alert.alert("¿Salir del reporte?",undefined,[
      {text:"Seguir editando",style:"cancel"},
      {text:"Guardar borrador",onPress:()=>keep()},
      {text:"Descartar",style:"destructive",onPress:()=>{setChanged(false);repeat();}},
    ]);
  });
  useEffect(()=>{
    clearReportCamera();
    let active=true;
    if(community)api<{accepting:boolean}>("estado").then(result=>{if(active)setOnline(result.accepting===true);}).catch(()=>{});
    return ()=>{active=false;};
  },[]);
  function change(next:Partial<Local>){
    if(item.pending||item.receipt)return;
    setChecks([false,false,false]);setError("");setChanged(true);
    setItem(old=>({...old,...next}));
  }
  function move(point:Camera,reference?:string){
    const {x,y,scale}=point;
    setCam({x,y,scale});setLastPin(true);
    const fields=draftLocation(item,reportAreaId(codeAt(atlas,point))??"",point,reference);
    if(fields.streetSource==="pin")fields.street=referenceAt(point);
    change(fields);
  }
  function finish(){
    setChanged(false);setBusy(false);disablePrevention();
    if(start.editing&&router.canGoBack())router.back();
    else router.replace("/actividad/"+item.id);
  }
  function keep(){
    if(sending.current)return;
    try{storeReport(item);finish();}
    catch{setError("No se pudo guardar en este dispositivo.");}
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
  function addPhoto(){
    Alert.alert("Agregar foto", "Evita rostros, placas y domicilios.",[
      {text:"Cámara",onPress:()=>void photo(true)},
      {text:"Fototeca",onPress:()=>void photo(false)},
      {text:"Cancelar",style:"cancel"},
    ]);
  }
  function review(){
    Keyboard.dismiss();
    const message=validateReport(item);
    if(message){setError(message);return;}
    setPreview(true);setError("");
    if(previewPin)setCam({...previewPin,scale:1.55});
  }
  async function submit(){
    if(sending.current||!checks.every(Boolean)||!online)return;
    sending.current=true;setBusy(true);setError("");
    try{
      const payload=forReview(item,checks);
      const pending={...item,pending:true};
      storeReport(pending);setItem(pending);setChanged(false);
      const receipt=readReceipt(await api("reportes","POST",payload),item.id);
      storeReport({...item,receipt,pending:receipt.status==="reviewing"});
      finish();
    }catch(e){
      if(e instanceof DraftError&&!item.pending){
        storeReport(item);setItem(item);setChecks([false,false,false]);setPreview(false);
        if(item.pin)setCam({...item.pin,scale:2.5});
      }
      setError(e instanceof Error&&e.message!=="Network request failed"?e.message:"No se confirmó el envío. Reintenta con este reporte.");
    }finally{setBusy(false);sending.current=false;}
  }
  const action=preview?online?"Publicar":"Guardar borrador":"Revisar";
  const title=preview?"Vista previa":start.editing?"Editar reporte":"Nuevo reporte";
  const disabled=busy||(preview&&(online?!checks.every(Boolean):!!item.pending));
  const perform=()=>{if(!disabled){if(!preview)review();else if(online)void submit();else keep();}};
  const back=()=>{
    if(preview&&!item.pending){
      setPreview(false);setChecks([false,false,false]);setError("");
      if(item.pin)setCam({...item.pin,scale:2.5});
    }else if(router.canGoBack())router.back();
    else router.replace("/");
  };
  const leftIcon=preview&&!item.pending?"back":"close";
  const leftLabel=leftIcon==="back"?"Volver a editar":"Cerrar";
  const actionIcon=!preview?"arrow":online?"share":"check";
  return <>
    <Stack.Screen options={{title,headerShown:true,gestureEnabled:!busy,
      ...(Platform.OS==="android"?{headerBackVisible:false,
        headerLeft:()=><Circle label={leftLabel} icon={leftIcon} onPress={back} disabled={busy}/>,
        headerRight:()=><Circle label={action} icon={actionIcon} testID={preview?online?"publish":"draft-save":"preview"} onPress={perform} disabled={disabled}/>,
      }:{})}}/>
    {Platform.OS==="ios"&&<Stack.Toolbar placement="left">
      <Stack.Toolbar.Button icon={leftIcon==="back"?"chevron.left":"xmark"} accessibilityLabel={leftLabel} disabled={busy} onPress={back}/>
    </Stack.Toolbar>}
    {Platform.OS==="ios"&&<Stack.Toolbar placement="right">
      <Stack.Toolbar.Button icon={!preview?"arrow.right":online?"paperplane.fill":"checkmark"} accessibilityLabel={action} variant="prominent" disabled={disabled} onPress={perform}/>
    </Stack.Toolbar>}
    <KeyboardAvoidingView behavior="padding" style={s.grow} enabled={Platform.OS==="android"}>
      {!!error&&<Text accessibilityRole="alert" style={[s.body,{color:c.red,backgroundColor:"#ffeff2",paddingHorizontal:18,paddingVertical:12}]}>{error}</Text>}
      <ScrollView key={preview?"review":"edit"} ref={scroll} contentInsetAdjustmentBehavior="automatic" automaticallyAdjustKeyboardInsets
        testID={preview?"review":"compose"} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={{paddingHorizontal:17,paddingTop:14,paddingBottom:insets.bottom+27,gap:15}}>
        {preview?<View style={s.group}>
          <Text style={s.h2}>{categories[item.topic]} · {item.street}</Text>
          <Text style={s.note}>{place?.name} · {item.observed}</Text>
          <Text style={s.body}>{item.summary}</Text>
          {previewPin&&<View style={{height:186,borderRadius:16,overflow:"hidden"}}><StreetLayer cam={{...previewPin,scale:1.55}} selected={previewPin} small readOnly frame={frame} onFrame={setFrame}/></View>}
          {previewPin&&online&&<Text style={s.note}>Este punto se publicará redondeado a una cuadrícula de 250 m.</Text>}
        </View>:<>
          <Select title="Problema" options={Object.values(categories)} testID="report-topic" index={keys.indexOf(item.topic)} onChange={i=>change({topic:keys[i]})}/>
          <View style={s.group}>
            {showMap&&<View style={{backgroundColor:c.white,borderRadius:16,overflow:"hidden"}}>
              <StreetSearch at={cam} choose={m=>move(m,m.street)}/>
              <View style={{height:220}}>
                <StreetLayer cam={cam} change={move} frame={frame} onFrame={setFrame} small selecting/>
                {!item.pin&&!lastPin&&<Pressable testID="use-point" accessibilityRole="button" onPress={()=>move(cam)}
                  style={[s.hit,{position:"absolute",left:10,bottom:33,paddingHorizontal:15,backgroundColor:c.white,borderRadius:23}]}>
                  <Text style={[s.link,{fontSize:15}]}>Usar este punto</Text>
                </Pressable>}
              </View>
            </View>}
            {lastPin&&!item.pin&&<Text style={s.note}>Fuera de cobertura. Elige la ciudad y escribe el cruce.</Text>}
            <PlacePicker label="Ciudad o alcaldía" report value={place?.name} testID="report-city" choose={area=>{
              if(area===item.area)return;
              const next=cameraFor(area);
              if(next)setCam({x:next.x,y:next.y,scale:1.5});
              setLastPin(false);change(draftLocation(item,area));
            }}/>
            <TextInput testID="street" accessibilityLabel="Calle y cruce" style={s.field} placeholder="Calle y cruce, sin número de casa" placeholderTextColor={c.muted}
              autoCorrect={false} onFocus={focusText} onBlur={blurText} maxLength={90} returnKeyType="done" value={item.street} onChangeText={street=>change({street,streetSource:undefined})}/>
          </View>
          <View style={s.group} onLayout={e=>{fieldsY.current=e.nativeEvent.layout.y;}}>
            <TextInput testID="summary" autoCorrect={false} onFocus={focusText} onBlur={blurText} accessible accessibilityLabel="Descripción" placeholder="¿Qué pasó?" placeholderTextColor={c.muted}
              multiline scrollEnabled style={[s.field,{minHeight:110,maxHeight:165,paddingTop:13,textAlignVertical:"top"}]} value={item.summary} maxLength={500} onChangeText={summary=>change({summary})}/>
            <View style={s.block}>
              {!item.photo&&<Pressable testID="add-photo" accessibilityRole="button" disabled={busy} onPress={addPhoto} style={[s.row,{minHeight:52}]}>
                <Icon name="camera" color={c.blue}/><Text style={s.link}>Agregar foto</Text>
              </Pressable>}
              {!item.photo&&<View style={s.rule}/>}
              <View style={[s.between,{minHeight:55}]}>
                <Text style={s.body}>Fecha</Text>
                {Platform.OS==="android"&&<Pressable accessibilityRole="button" onPress={()=>setPickDate(true)} style={s.hit}><Text style={s.link}>{item.observed}</Text></Pressable>}
                {(Platform.OS==="ios"||pickDate)&&<DateTimePicker testID="observed" mode="date" display={Platform.OS==="ios"?"compact":"default"}
                  minimumDate={new Date(2000,0,1)} maximumDate={new Date()} themeVariant="light"
                  value={Number.isFinite(date.getTime())?date:new Date()} onDismiss={()=>setPickDate(false)} onValueChange={(_,d)=>{setPickDate(false);change({observed:dayString(d)});}}/>}
              </View>
            </View>
          </View>
        </>}
        {item.photo&&<View>
          <Image source={{uri:"data:image/jpeg;base64,"+item.photo}} cachePolicy="none" contentFit="contain" style={{height:200,width:"100%",backgroundColor:c.white,borderRadius:16}} accessibilityLabel="Foto del reporte"/>
          {!preview&&<View style={{position:"absolute",top:8,right:8,borderRadius:23,backgroundColor:c.white}}>
            <Circle label="Quitar foto" icon="close" onPress={()=>change({photo:undefined})}/>
          </View>}
        </View>}
        {preview&&(online?<View style={s.group}>
          <View style={s.card}>{permissions.map((text,i)=><View key={i} style={s.row}>
            <Text style={[s.body,s.grow]}>{text}</Text>
            <Switch accessibilityLabel={text} disabled={busy} value={checks[i]} onValueChange={v=>setChecks(old=>old.map((x,j)=>i===j?v:x))}/>
          </View>)}</View>
          <Button label="Términos y privacidad" kind="plain" onPress={()=>router.push("/acerca")}/>
          {!item.pending&&<Button label="Guardar como borrador" kind="plain" disabled={busy} onPress={keep}/>}
        </View>:<Text style={s.body}>{item.pending?"Envío sin confirmar. Tu copia sigue disponible.":"Guarda este borrador en tu dispositivo. Aún no se puede publicar."}</Text>)}
      </ScrollView>
    </KeyboardAvoidingView>
  </>;
}
