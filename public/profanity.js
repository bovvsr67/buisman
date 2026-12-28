/* 욕설 필터 (서버/클라이언트 공용) — 글자 사이에 공백·기호를 넣어 우회해도 가립니다 */
(function(root){
 const W=['시발','씨발','씨바','시바','병신','븅신','개새끼','개세끼','새끼','좆','존나','지랄','염병','썅','느금마','애미','ㅅㅂ','ㅂㅅ','ㅈㄹ',
  'fuck','shit','bitch','asshole','bastard','cunt','dick','nigger','nigga','whore','slut'];
 const esc=c=>c.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),SEP='[\\s._\\-*~]*';
 const re=new RegExp(W.map(w=>[...w].map(esc).join(SEP)).join('|'),'gi');
 function clean(t){return String(t).replace(re,m=>'*'.repeat(Math.max(1,m.replace(/[\s._\-*~]/g,'').length)))}
 if(typeof module!=='undefined'&&module.exports)module.exports=clean;else root.cleanText=clean;
})(typeof self!=='undefined'?self:this);
