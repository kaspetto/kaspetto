import {normalize,search,verify} from './engine.mjs';
// Fixed Koren opening-verse excerpts, Michigan-Clairmont consonant transliteration decoded to Hebrew; final forms folded.
export const benchmarks=[
  {
    "book": "Genesis",
    "term": "תורה",
    "skip": 50,
    "positions": [
      6,
      56,
      106,
      156
    ],
    "verses": {
      "1:1": "בראשית ברא אלהימ את השמימ ואת הארצ",
      "1:2": "והארצ היתה תהו ובהו וחשכ על פני תהומ ורוח אלהימ מרחפת על פני המימ",
      "1:3": "ויאמר אלהימ יהי אור ויהי אור",
      "1:4": "וירא אלהימ את האור כי טוב ויבדל אלהימ בינ האור ובינ החשכ",
      "1:5": "ויקרא אלהימ לאור יומ ולחשכ קרא לילה ויהי ערב ויהי בקר יומ אחד"
    },
    "source": "https://users.cecs.anu.edu.au/~bdm/dilugim/data/genesis.koren"
  },
  {
    "book": "Exodus",
    "term": "תורה",
    "skip": 50,
    "positions": [
      8,
      58,
      108,
      158
    ],
    "verses": {
      "1:1": "ואלה שמות בני ישראל הבאימ מצרימה את יעקב איש וביתו באו",
      "1:2": "ראובנ שמעונ לוי ויהודה",
      "1:3": "יששכר זבולנ ובנימנ",
      "1:4": "דנ ונפתלי גד ואשר",
      "1:5": "ויהי כל נפש יצאי ירכ יעקב שבעימ נפש ויוספ היה במצרימ",
      "1:6": "וימת יוספ וכל אחיו וכל הדור ההוא"
    },
    "source": "https://users.cecs.anu.edu.au/~bdm/dilugim/data/exodus.koren"
  },
  {
    "book": "Leviticus",
    "term": "יהוה",
    "skip": 8,
    "positions": [
      2,
      10,
      18,
      26
    ],
    "verses": {
      "1:1": "ויקרא אל משה וידבר יהוה אליו מאהל מועד לאמר"
    },
    "source": "https://users.cecs.anu.edu.au/~bdm/dilugim/data/leviticus.koren"
  },
  {
    "book": "Numbers",
    "term": "תורה",
    "skip": -50,
    "positions": [
      164,
      114,
      64,
      14
    ],
    "verses": {
      "1:1": "וידבר יהוה אל משה במדבר סיני באהל מועד באחד לחדש השני בשנה השנית לצאתמ מארצ מצרימ לאמר",
      "1:2": "שאו את ראש כל עדת בני ישראל למשפחתמ לבית אבתמ במספר שמות כל זכר לגלגלתמ",
      "1:3": "מבנ עשרימ שנה ומעלה כל יצא צבא בישראל תפקדו אתמ לצבאתמ אתה ואהרנ"
    },
    "source": "https://users.cecs.anu.edu.au/~bdm/dilugim/data/numbers.koren"
  },
  {
    "book": "Deuteronomy",
    "term": "תורה",
    "skip": -49,
    "positions": [
      426,
      377,
      328,
      279
    ],
    "verses": {
      "1:1": "אלה הדברימ אשר דבר משה אל כל ישראל בעבר הירדנ במדבר בערבה מול סופ בינ פארנ ובינ תפל ולבנ וחצרת ודי זהב",
      "1:2": "אחד עשר יומ מחרב דרכ הר שעיר עד קדש ברנע",
      "1:3": "ויהי בארבעימ שנה בעשתי עשר חדש באחד לחדש דבר משה אל בני ישראל ככל אשר צוה יהוה אתו אלהמ",
      "1:4": "אחרי הכתו את סיחנ מלכ האמרי אשר יושב בחשבונ ואת עוג מלכ הבשנ אשר יושב בעשתרת באדרעי",
      "1:5": "בעבר הירדנ בארצ מואב הואיל משה באר את התורה הזאת לאמר",
      "1:6": "יהוה אלהינו דבר אלינו בחרב לאמר רב לכמ שבת בהר הזה",
      "1:7": "פנו וסעו לכמ ובאו הר האמרי ואל כל שכניו בערבה בהר ובשפלה ובנגב ובחופ הימ ארצ הכנעני והלבנונ עד הנהר הגדל נהר פרת",
      "1:8": "ראה נתתי לפניכמ את הארצ באו ורשו את הארצ אשר נשבע יהוה לאבתיכמ לאברהמ ליצחק וליעקב לתת להמ ולזרעמ אחריהמ"
    },
    "source": "https://users.cecs.anu.edu.au/~bdm/dilugim/data/deuteronomy.koren"
  }
];
export function runBenchmarks(){return benchmarks.map(b=>{const n=normalize(Object.values(b.verses).join('\n')); const result=search(n.letters,[Array.from(b.term)],Math.abs(b.skip),Math.abs(b.skip),b.skip<0?'reverse':'forward',1000);const match=result.matches.find(m=>m.skip===b.skip&&m.positions.length===b.positions.length&&m.positions.every((p,i)=>p+1===b.positions[i]));return {...b,pass:!!match&&verify(n.letters,match).every(x=>x.valid),actual:match?match.positions.map(x=>x+1):null};});}
