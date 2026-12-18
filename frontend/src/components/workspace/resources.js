"use client";
import { useEffect,useState } from "react";
import {api} from "@/lib/axios";
import {useWorkspace} from "./UI";

// Each mounted view owns its data. Never share results across accounts.
export function useResource(path,revision=0){
 const [result,set]=useState({});
 const {tick}=useWorkspace();
 useEffect(()=>{
  if(!path)return;
  const controller=new AbortController();
  api.get(path,{signal:controller.signal,timeout:30000}).then(({data})=>{
   if(!controller.signal.aborted)set({path,data,updated:new Date().toISOString()})
  }).catch(e=>{
   if(!controller.signal.aborted)set({path,error:e.response?.status===401?"Sign in again to continue.":e.response?.status===403?"Access denied.":"Data unavailable. Retry in a moment."})
  });
  return ()=>controller.abort()
 },[path,tick,revision]);
 return result.path===path?result:{};
}
export function incidentEvents(incidents=[]){
 return incidents.flatMap(i=>[["opened",i.openedAt],["resolved",i.resolvedAt]].filter(([,time])=>time).map(([event,time])=>({
 key:i.id+event,title:i.title,event,time,severity:event==="resolved"?"Recovery":"Incident",href:'/incidents#'+i.id
 }))).sort((a,b)=>Date.parse(b.time)-Date.parse(a.time))
}
