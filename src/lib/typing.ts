/** Text and scoring for the typing test. */
export type TypingLanguage = 'en' | 'hi' | 'mr';
export type TypingLevel = 'easy' | 'normal' | 'hard';

/** easy: common words in any order. normal and hard: whole sentences. */
const TEXTS: Record<TypingLanguage, Record<TypingLevel, string[]>> = {
  en: {
    easy: 'the and you that was for are with his they this have from one had word but not what all were when your can said there use each which she how their will other about out many then them these some her would make like him into time has look two more write see number way could people my than first water been call who now find long down day did get come made may part'.split(' '),
    normal: [
      'Good typing is a habit built a little each day.',
      'Keep your eyes on the screen and rest your fingers on the home row.',
      'The morning train was full, but everyone found a place to stand.',
      'She wrote a short letter to her friend and posted it before lunch.',
      'Fresh bread from the corner shop is best when it is still warm.',
      'When you make fewer mistakes, you stop less often and move faster.',
      'The river rises every year after the first heavy rain of the season.',
      'He keeps his tools in a wooden box that belonged to his father.',
      'A clear question often brings a better answer than a long one.',
      'Children were flying bright paper kites from the roof of the school.',
      'Take a short break whenever your hands or shoulders feel tired.',
      'The library stays open late on weekdays so that students can study.',
      'We planted a small mango tree behind the house many years ago.',
      'Save your work often, because the power may fail without warning.',
      'The old clock in the hall is always five minutes ahead.',
      'It takes patience to learn a new skill and practice to keep it.',
    ],
    hard: [
      'Invoice No. 4827 for Rs. 15,960 is due on 30 June 2026.',
      '"Please call me after 6:30 p.m.," she said, "or send an e-mail instead."',
      'The meeting (Room 12-B) starts at 9:45; bring 3 copies of the report.',
      'Flight AI-302 leaves Gate 17 at 21:05, not at 20:15 as printed.',
      'Mix 250 g of flour, 2 eggs & 1/2 cup of milk; then wait 20 minutes.',
      "Dr. Mehta's clinic is at 48/2, Station Road, near the post office.",
      'Sales grew by 12.5% in March, 8% in April, and only 3.75% in May.',
      'Has the order #90618 reached Nagpur yet, or is it still in Pune?',
      'Use a strong password: at least 12 characters, with A-Z, 0-9 and symbols.',
    ],
  },
  hi: {
    easy: 'और यह वह है हम तुम आप घर पानी दिन रात काम नाम बात समय लोग देश गांव शहर बच्चा किताब स्कूल रास्ता हाथ आंख मन फूल पेड़ नदी आकाश सूरज चांद हवा खाना दूध चाय सुबह शाम आज कल अच्छा बड़ा छोटा नया पुराना सुंदर साफ लाल हरा सफेद'.split(' '),
    normal: [
      'अच्छी टाइपिंग रोज के थोड़े अभ्यास से आती है।',
      'अपनी नजर स्क्रीन पर रखें और उंगलियों को सही जगह पर टिकाएं।',
      'पहले शुद्धता पर ध्यान दें, गति अपने आप बढ़ जाएगी।',
      'सुबह की ट्रेन में भीड़ थी, फिर भी सबको जगह मिल गई।',
      'बच्चे स्कूल की छत से रंग बिरंगी पतंगें उड़ा रहे थे।',
      'पहली बारिश के बाद नदी का पानी हर साल बढ़ जाता है।',
      'उसने अपने मित्र को एक छोटा सा पत्र लिखा।',
      'हमने घर के पीछे आम का एक छोटा पेड़ लगाया था।',
      'पुस्तकालय शाम को देर तक खुला रहता है।',
      'थकान होने पर हाथों को थोड़ा आराम जरूर दें।',
      'साफ सवाल पूछने पर अक्सर अच्छा जवाब मिलता है।',
    ],
    hard: [
      'बैठक 15 जनवरी 2026 को सुबह 10:30 बजे कमरा नंबर 12 में होगी।',
      'बिल की कुल राशि 15,960 रुपये है, जिसमें 18% कर शामिल है।',
      '"क्या आप कल आएंगे?" उसने पूछा, "या हम सोमवार को मिलें?"',
      'आवेदन क्रमांक 4827 की अंतिम तिथि 30 जून है; कृपया समय पर भेजें।',
      'दुकान (स्टेशन रोड, 48/2) सुबह 9 से रात 8 बजे तक खुली रहती है।',
      'मार्च में बिक्री 12.5% बढ़ी, पर अप्रैल में केवल 3% बढ़ी।',
    ],
  },
  mr: {
    easy: 'आणि हा ती ते आहे आम्ही तुम्ही आपण घर पाणी दिवस रात्र काम नाव वेळ लोक देश गाव शहर मुलगा पुस्तक शाळा रस्ता हात डोळा मन फूल झाड नदी आकाश सूर्य चंद्र वारा जेवण दूध चहा सकाळ आज उद्या चांगला मोठा लहान नवीन जुना सुंदर लाल हिरवा पांढरा'.split(' '),
    normal: [
      'चांगले टायपिंग रोजच्या थोड्या सरावाने येते.',
      'आपली नजर पडद्यावर ठेवा आणि बोटे योग्य जागी ठेवा.',
      'आधी अचूकतेकडे लक्ष द्या, वेग आपोआप वाढेल.',
      'सकाळच्या गाडीत गर्दी होती, तरी सगळ्यांना जागा मिळाली.',
      'मुले शाळेच्या गच्चीवरून रंगीत पतंग उडवत होती.',
      'पहिल्या पावसानंतर नदीचे पाणी दरवर्षी वाढते.',
      'तिने आपल्या मैत्रिणीला एक छोटे पत्र लिहिले.',
      'आम्ही घराच्या मागे आंब्याचे एक लहान झाड लावले होते.',
      'वाचनालय संध्याकाळी उशिरापर्यंत उघडे असते.',
      'हात दुखू लागले की थोडी विश्रांती घ्या.',
      'स्पष्ट प्रश्न विचारला की उत्तरही चांगले मिळते.',
    ],
    hard: [
      'बैठक 15 जानेवारी 2026 रोजी सकाळी 10:30 वाजता खोली क्रमांक 12 मध्ये होईल.',
      'बिलाची एकूण रक्कम 15,960 रुपये आहे, त्यात 18% कर धरला आहे.',
      '"तुम्ही उद्या येणार का?" तिने विचारले, "की आपण सोमवारी भेटू?"',
      'अर्ज क्रमांक 4827 ची शेवटची तारीख 30 जून आहे; कृपया वेळेत पाठवा.',
      'दुकान (स्टेशन रोड, 48/2) सकाळी 9 ते रात्री 8 पर्यंत उघडे असते.',
      'मार्चमध्ये विक्री 12.5% वाढली, पण एप्रिलमध्ये फक्त 3% वाढली.',
    ],
  },
};

/** One way to write each letter, so Hindi and Marathi keyboards that differ still match. */
export const toWords = (text: string) => text.normalize('NFC').trim().split(/\s+/).filter(Boolean);

/** Shuffled pieces, repeated until there are enough words. The same piece never comes twice in a row. */
export function repeatShuffled(pieces: string[], count: number, random: () => number = Math.random): string[] {
  const words: string[] = [];
  let last = '';
  while (pieces.length > 0 && words.length < count) {
    const round = [...pieces];
    for (let i = round.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [round[i], round[j]] = [round[j], round[i]];
    }
    if (round.length > 1 && round[0] === last) round.push(round.shift()!);
    for (const piece of round) words.push(...toWords(piece));
    last = round[round.length - 1];
  }
  return words;
}

/** Enough new text for the whole test, even at 200 words a minute. */
export const makeTypingText = (lang: TypingLanguage, level: TypingLevel, seconds: number, random?: () => number) =>
  repeatShuffled(TEXTS[lang][level], Math.ceil((seconds / 60) * 200), random);

/**
 * Scores word by word, so a missed letter spoils one word and not everything after it.
 * Five correct characters, spaces included, count as one word.
 */
export function scoreTyping(target: string[], typed: string, seconds: number) {
  const words = toWords(typed);
  // The word still being typed is not wrong for being short.
  const open = /\s$/.test(typed) ? -1 : words.length - 1;
  let correct = 0;
  let mistakes = 0;
  const missed: string[] = [];
  words.forEach((word, i) => {
    const expected = Array.from(target[i] ?? '');
    const actual = Array.from(word);
    const right = actual.filter((char, n) => char === expected[n]).length;
    const wrong = (i === open ? actual.length : Math.max(actual.length, expected.length)) - right;
    correct += right + (i < words.length - 1 && wrong === 0 ? 1 : 0);
    mistakes += wrong;
    if (wrong > 0 && target[i] && !missed.includes(target[i])) missed.push(target[i]);
  });
  const total = correct + mistakes;
  return {
    wpm: seconds > 0 ? Math.round(correct / 5 / (seconds / 60)) : 0,
    // 100% only when there is no mistake at all.
    accuracy: mistakes ? Math.min(99, Math.round((correct / total) * 100)) : 100,
    mistakes,
    missed,
  };
}

/** Letters as people see them: a Hindi letter keeps its vowel sign and joined consonants. */
export function splitLetters(word: string): string[] {
  if (typeof Intl === 'undefined' || !('Segmenter' in Intl)) return [word];
  return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(word), (s) => s.segment);
}
