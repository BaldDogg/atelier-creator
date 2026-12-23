import {selectedGarments} from './state.mjs';
/** Pure helpers for the game avatar resource cache. */
export function cachedPromise(cache,key,factory){
  if(!cache.has(key)){
    const value=Promise.resolve().then(factory).catch(error=>{
      if(cache.get(key)===value)cache.delete(key);
      throw error;
    });
    cache.set(key,value);
  }
  return cache.get(key);
}
export function avatarResources(state,hairOptions,garments,world){
  const hairNames=world
    ? (state.head==='robot'||(state.kit==='enginseer'&&state.head!=='felinid')||state.hairstyle==='none'?[]:hairOptions.filter(name=>name===state.hairstyle))
    : hairOptions;
  const garmentNames=world
    ? Object.keys(garments).filter(name=>selectedGarments(state).includes(name))
    : Object.keys(garments);
  const meshNames=[...hairNames,...garmentNames];
  const baseTextures=world?(state.bodyType==='male'?['suit-male','skin-male','eyes']:['suit','skin','eyes']):['suit','skin','eyes','suit-male','skin-male'];
  const felineTextures=(!world||state.head==='felinid')?['eyes-felinid','felinid-tail','felinid-tail-normal']:[];
  const textures=[...new Set([...baseTextures,...felineTextures,...hairNames,...garmentNames.flatMap(name=>[garments[name].texture,garments[name].normal,garments[name].ao,garments[name].rough,garments[name].metal]).filter(Boolean)])];
  return {hairNames,garmentNames,meshNames,textures};
}
