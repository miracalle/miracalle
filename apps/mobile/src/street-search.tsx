import {useDeferredValue,useMemo,useState} from "react";
import {FlatList,Keyboard,KeyboardAvoidingView,Modal,Platform,Pressable,Text,TextInput,View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {suggestions,type Point,type Match} from "@miracalle/contracts/streets.ts";
import {atlas,base} from "@/street-layer";
import {Icon,Circle,c,s} from "@/ui";

export function StreetSearch({at,choose,short=false}:{at:Point;choose:(m:Match)=>void;short?:boolean}){
  const [visible,setVisible]=useState(false);
  const [query,setQuery]=useState("");
  const search=useDeferredValue(query);
  const insets=useSafeAreaInsets();
  const list=useMemo(()=>visible?suggestions(atlas,base,search,at):[],[visible,search,at]);
  function close(){Keyboard.dismiss();setVisible(false);setQuery("");}
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Buscar calle o colonia" testID="street-search"
      style={[s.row,{minHeight:48,paddingHorizontal:15}]} onPress={()=>{Keyboard.dismiss();setVisible(true);}}>
      <Icon name="search" color={c.ink} size={20}/>
      <Text style={[s.body,{flexShrink:1,fontSize:16}]} numberOfLines={1}>{short?"Calle o colonia":"Buscar calle o colonia"}</Text>
    </Pressable>
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS==="android"} style={[s.grow,{paddingTop:insets.top+12,backgroundColor:c.white}]}>
        <View style={[s.row,{paddingHorizontal:16,paddingBottom:12}]}>
          <TextInput testID="street-query" autoFocus autoCorrect={false} clearButtonMode="while-editing"
            accessibilityLabel="Buscar calle o colonia" placeholder="Calle o colonia" placeholderTextColor={c.muted}
            style={[s.field,s.grow,{backgroundColor:c.paper}]} value={query} onChangeText={setQuery} returnKeyType="search"
            onSubmitEditing={()=>{if(list.length&&query===search){choose(list[0]);close();}}}/>
          <Circle label="Cancelar" icon="close" onPress={close}/>
        </View>
        <FlatList data={list} keyExtractor={m=>m.name} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          contentContainerStyle={{paddingHorizontal:22,paddingBottom:insets.bottom+20}}
          ListEmptyComponent={<Text style={s.body}>Sin coincidencias en CDMX, Chalco o Toluca.</Text>}
          ItemSeparatorComponent={()=><View style={s.rule}/>} renderItem={({item,index})=>
            <Pressable testID={"street-match-"+index} accessibilityRole="button" onPress={()=>{choose(item);close();}}
              style={({pressed})=>[s.row,{minHeight:66,paddingVertical:10,opacity:pressed?.5:1}]}>
              <Icon name={item.street?"road":"pin"} color={c.blue}/><View style={s.grow}>
                <Text style={s.label}>{item.name}</Text><Text style={s.note}>{item.detail}</Text>
              </View><Icon name="next" size={15} color={c.muted}/>
            </Pressable>}/>
      </KeyboardAvoidingView>
    </Modal>
  </>;
}
