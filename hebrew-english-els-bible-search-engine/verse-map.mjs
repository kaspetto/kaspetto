// Based on Open Scriptures morphhb wlc/VerseMap.xml, Hebrew/KJV versification differences.
export function kjvReferences(ref,edition,map){
 if(edition==='kjv')return {refs:[ref],note:''};
 const m=map[ref];if(m)return {refs:m.refs,note:m.partial?'Hebrew verse overlaps these KJV verses; individual letter-to-English-word alignment is not implied.':''};
 const title=ref.match(/^(Psalms \d+):1$/);
 if(title&&map[title[1]+':2']?.refs.includes(ref))return {refs:[ref],note:'Hebrew psalm heading has no numbered KJV verse. First numbered KJV verse shown for context.'};
 return {refs:[ref],note:''};
}
