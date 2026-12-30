// Plain text only. Never load images or follow links from an archive record.
function readable(value){
 let s=String(value||'')
 if(s.includes('&'))s=s.replace(/&(amp|lt|gt|quot|apos|nbsp|rsquo|lsquo|ldquo|rdquo|ndash|mdash|hellip|#\d+|#x[\da-f]+);/gi,(m,k)=>{
   k=k.toLowerCase()
   if(k[0]!=='#')return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',rsquo:'’',lsquo:'‘',ldquo:'“',rdquo:'”',ndash:'–',mdash:'—',hellip:'…'}[k]
   const n=Number(k.slice(1).replace(/^x/,'0x'))
   return n<=0x10ffff?String.fromCodePoint(n):' '
 })
 if(s.includes('<'))s=s.replace(/<!--[\s\S]*?-->/g,' ')
 .replace(/<(head|script|style|noscript|template|svg|iframe)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ')
 .replace(/<\/?(?:br|p|div|li|tr|h[1-6]|blockquote)\b[^>]*>/gi,'\n')
 .replace(/<\/?[a-z!](?:"[^"]*"|'[^']*'|[^'"<>])*>/gi,' ')
 if(s.includes('['))s=s.replace(/^[ \t]*\[[^\]\n]+\]:[ \t]*\S+.*$/gm,'')
 .replace(/!?\[([^\]\n]*)\](?:\((?:[^()]|\([^()]*\))*\)|\[[^\]\n]*\])/g,'$1')
 return s.replace(/\b(?:https?|ftp):\/\/[^\s<>]+|(?<!:)\/\/[a-z0-9.-]+\.[a-z]+[^\s<>]*|\b(?:www\.|mailto:|cid:|data:\w+\/)[^\s<>]+/gi,' ')
 .replace(/\b[\w.+%-]{1,128}@[\w.-]+\.\w+|\b(?:[\w-]+\.)+(?:[a-z]{2,24}(?=\/)|com|org|net|edu|gov|mil|info|io|co|us|uk|ca|me|ly|world|biz|tv|ai|app|de|fr|ru|cn|xyz|news|online|site)\b(?:[/?#][^\s<>]*)?/gi,' ')
 .replace(/[ \t]+/g,' ').replace(/\n\s*\n+/g,'\n\n').trim()
}
