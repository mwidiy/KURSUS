export type BlockCode = "1A" | "1B" | "1C";
export type QuestionType = "error" | "scramble" | "context";

export interface Stage1ContrastExample {
  sentence: string;
  highlight?: string;
  tag: string;
  isTrap?: boolean;
}

export interface Stage1Question {
  id: string;
  blockCode: BlockCode;
  type: QuestionType;
  prompt: string;
  // For error spotting
  tokens?: string[];
  wrongTokenIndex?: number;
  fixOptions?: string[];
  correctFix?: string;
  // For scramble
  chips?: string[];
  validAnswers?: string[];
  // For context
  contextLabel?: string;
  options?: { text: string; isCorrect: boolean }[];
  expectedAnswer: string;
  explanationId: string;
}

export interface GrammarBlock {
  code: BlockCode;
  tabLabel: string;
  title: string;
  ruleDescription: string;
  examples: Stage1ContrastExample[];
  questions: Stage1Question[];
}

export const BAB1_GRAMMAR_BLOCKS: GrammarBlock[] = [
  {
    code: "1A",
    tabLabel: "1A • Posisi V2",
    title: "Hukum Posisi Kata Kerja ke-2 (V2)",
    ruleDescription:
      "Apa pun unsur yang ditaruh di posisi pertama (subjek, kata tanya W-Frage, atau keterangan tempat/waktu), kata kerja utama (Verb) wajib mengunci posisi ke-2.",
    examples: [
      {
        sentence: "1. Ich komme aus Jakarta.",
        highlight: "komme",
        tag: "✓ Normal",
      },
      {
        sentence: "2. Aus Jakarta komme ich.",
        highlight: "komme",
        tag: "✓ Tetap V2",
      },
      {
        sentence: "3. Woher du kommst?",
        highlight: "du kommst",
        tag: "✗ Jebakan Indo",
        isTrap: true,
      },
    ],
    questions: [
      {
        id: "1A-err-1",
        blockCode: "1A",
        type: "error",
        prompt: "Ketuk bagian yang melanggar hukum V2, lalu pilih perbaikannya:",
        tokens: ["Woher", "du kommst", "?"],
        wrongTokenIndex: 1,
        fixOptions: ["kommst du", "du kommst", "kommen du"],
        correctFix: "kommst du",
        expectedAnswer: "Woher kommst du?",
        explanationId:
          "Kata tanya 'Woher' sudah mengisi posisi 1, jadi kata kerja 'kommst' wajib di posisi ke-2 sebelum subjek 'du'.",
      },
      {
        id: "1A-scr-1",
        blockCode: "1A",
        type: "scramble",
        prompt: "Susun kata acak berikut sesuai hukum posisi kata kerja ke-2:",
        chips: ["aus", "komme", "ich", "Jakarta"],
        validAnswers: ["Ich komme aus Jakarta", "Aus Jakarta komme ich"],
        expectedAnswer: "Ich komme aus Jakarta",
        explanationId:
          "Kalimat pernyataan standar menaruh subjek 'Ich' di posisi 1 dan kata kerja 'komme' di posisi 2 (atau 'Aus Jakarta komme ich').",
      },
      {
        id: "1A-ctx-1",
        blockCode: "1A",
        type: "context",
        contextLabel: "Lawan bicara: Atasan / Baru kenal",
        prompt: "Pilih kalimat tanya asal yang tepat (formal & V2 benar):",
        options: [
          { text: "Woher kommen Sie?", isCorrect: true },
          { text: "Woher Sie kommen?", isCorrect: false },
        ],
        expectedAnswer: "Woher kommen Sie?",
        explanationId:
          "Dalam W-Frage formal, 'Woher' di posisi 1 → 'kommen' (V2) di posisi 2 → subjek 'Sie' di posisi 3.",
      },
      {
        id: "1A-err-2",
        blockCode: "1A",
        type: "error",
        prompt: "Ketuk bagian yang salah pada kalimat inversi tempat ini:",
        tokens: ["Aus Bandung", "ich komme", "."],
        wrongTokenIndex: 1,
        fixOptions: ["komme ich", "ich komme", "kommst ich"],
        correctFix: "komme ich",
        expectedAnswer: "Aus Bandung komme ich.",
        explanationId:
          "Karena 'Aus Bandung' menempati posisi 1 (satu kesatuan keterangan), kata kerja 'komme' tetap harus berada di posisi 2.",
      },
      {
        id: "1A-scr-2",
        blockCode: "1A",
        type: "scramble",
        prompt: "Rakit pertanyaan W-Frage untuk menanyakan nama (formal):",
        chips: ["Sie", "heißen", "Wie", "?"],
        validAnswers: ["Wie heißen Sie?", "Wie heißen Sie"],
        expectedAnswer: "Wie heißen Sie?",
        explanationId:
          "'Wie' (posisi 1) + kata kerja 'heißen' (posisi 2) + subjek 'Sie' (posisi 3).",
      },
      {
        id: "1A-ctx-2",
        blockCode: "1A",
        type: "context",
        contextLabel: "Situasi: Menyebut bahasa (awal kalimat keterangan)",
        prompt: "Pilih kalimat dengan posisi kata kerja ke-2 yang benar:",
        options: [
          { text: "Heute spreche ich Deutsch.", isCorrect: true },
          { text: "Heute ich spreche Deutsch.", isCorrect: false },
        ],
        expectedAnswer: "Heute spreche ich Deutsch.",
        explanationId:
          "Jangan menaruh subjek sebelum verb jika posisi 1 sudah diisi 'Heute'. Kata kerja 'spreche' wajib di posisi 2.",
      },
      {
        id: "1A-err-3",
        blockCode: "1A",
        type: "error",
        prompt: "Temukan kesalahan urutan kata pada pertanyaan bahasa ini:",
        tokens: ["Welche Sprachen", "du sprichst", "?"],
        wrongTokenIndex: 1,
        fixOptions: ["sprichst du", "du sprichst", "sprechen du"],
        correctFix: "sprichst du",
        expectedAnswer: "Welche Sprachen sprichst du?",
        explanationId:
          "'Welche Sprachen' adalah satu blok kata tanya (posisi 1), sehingga 'sprichst' wajib langsung di posisi 2.",
      },
      {
        id: "1A-scr-3",
        blockCode: "1A",
        type: "scramble",
        prompt: "Susun kalimat perkenalan diri berikut dengan benar:",
        chips: ["Pratama", "ist", "Name", "Mein"],
        validAnswers: ["Mein Name ist Pratama"],
        expectedAnswer: "Mein Name ist Pratama",
        explanationId:
          "'Mein Name' = satu frasa subjek di posisi 1, diikuti kata kerja 'ist' di posisi 2.",
      },
    ],
  },
  {
    code: "1B",
    tabLabel: "1B • Konjugasi",
    title: "Konjugasi Singular & Formal (Sie)",
    ruleDescription:
      "Akhiran kata kerja reguler berubah mengikuti subjeknya: ich (-e), du (-st), er/sie (-t), dan formal Sie (-en). Khusus verb berakhiran bunyi -s/-ß seperti heißen, subjek du cukup pakai -t (du heißt).",
    examples: [
      {
        sentence: "1. Ich komme / du kommst / er kommt",
        highlight: "komm-",
        tag: "✓ -e / -st / -t",
      },
      {
        sentence: "2. Sie heißen / Sie kommen",
        highlight: "-en",
        tag: "✓ Formal Sie",
      },
      {
        sentence: "3. Er komme aus Indonesien.",
        highlight: "komme",
        tag: "✗ Jebakan Indo",
        isTrap: true,
      },
    ],
    questions: [
      {
        id: "1B-err-1",
        blockCode: "1B",
        type: "error",
        prompt: "Ketuk kata kerja yang konjugasinya salah untuk subjek 'er':",
        tokens: ["Er", "komme", "aus", "Indonesien."],
        wrongTokenIndex: 1,
        fixOptions: ["kommt", "kommst", "kommen"],
        correctFix: "kommt",
        expectedAnswer: "Er kommt aus Indonesien.",
        explanationId:
          "Subjek orang ketiga tunggal 'er' atau 'sie' (dia) memakai akhiran -t (kommt), bukan -e.",
      },
      {
        id: "1B-ctx-1",
        blockCode: "1B",
        type: "context",
        contextLabel: "Lawan bicara: Direktur perusahaan",
        prompt: "Pilih sapaan & pertanyaan nama yang tepat:",
        options: [
          { text: "Guten Tag! Wie heißen Sie?", isCorrect: true },
          { text: "Hallo! Wie heißt du?", isCorrect: false },
        ],
        expectedAnswer: "Guten Tag! Wie heißen Sie?",
        explanationId:
          "Untuk atasan/orang baru secara formal gunakan 'Guten Tag!' dan konjugasi Sie (-en): 'heißen Sie'.",
      },
      {
        id: "1B-scr-1",
        blockCode: "1B",
        type: "scramble",
        prompt: "Susun pertanyaan asal untuk teman sebaya (du):",
        chips: ["du", "aus", "kommst", "Woher", "?"],
        validAnswers: ["Woher kommst du?", "Woher kommst du"],
        expectedAnswer: "Woher kommst du?",
        explanationId:
          "Subjek 'du' berpasangan dengan akhiran -st (kommst) di posisi ke-2.",
      },
      {
        id: "1B-err-2",
        blockCode: "1B",
        type: "error",
        prompt: "Perbaiki kesalahan konjugasi pada sapaan formal berikut:",
        tokens: ["Wie", "heißt", "Sie", "bitte?"],
        wrongTokenIndex: 1,
        fixOptions: ["heißen", "heiße", "heißst"],
        correctFix: "heißen",
        expectedAnswer: "Wie heißen Sie bitte?",
        explanationId:
          "Subjek formal 'Sie' (huruf S kapital) selalu menggunakan bentuk dasar -en: 'heißen'.",
      },
      {
        id: "1B-ctx-2",
        blockCode: "1B",
        type: "context",
        contextLabel: "Lawan bicara: Teman sekelas baru (santai)",
        prompt: "Pilih kalimat meminta teman mengeja namanya:",
        options: [
          { text: "Wie schreibt man das? Buchstabier bitte.", isCorrect: true },
          { text: "Wie schreibt man das? Buchstabieren Sie bitte.", isCorrect: false },
        ],
        expectedAnswer: "Wie schreibt man das? Buchstabier bitte.",
        explanationId:
          "Untuk teman santai (du), gunakan perintah singkat 'Buchstabier bitte'. Bentuk 'Buchstabieren Sie bitte' untuk formal.",
      },
      {
        id: "1B-scr-2",
        blockCode: "1B",
        type: "scramble",
        prompt: "Susun kalimat: Dia (perempuan) tinggal/berasal dari Jerman:",
        chips: ["Deutschland", "Sie", "kommt", "aus"],
        validAnswers: ["Sie kommt aus Deutschland"],
        expectedAnswer: "Sie kommt aus Deutschland",
        explanationId:
          "'Sie' (dia perempuan, kata kerja 'kommt' akhiran -t) berbeda dengan 'Sie' (Anda, kata kerja 'kommen' akhiran -en).",
      },
      {
        id: "1B-err-3",
        blockCode: "1B",
        type: "error",
        prompt: "Ketuk akhiran yang salah pada kalimat untuk subjek 'du':",
        tokens: ["Wie", "heißen", "du", "?"],
        wrongTokenIndex: 1,
        fixOptions: ["heißt", "heiße", "heißst"],
        correctFix: "heißt",
        expectedAnswer: "Wie heißt du?",
        explanationId:
          "Kata dasar 'heiß-' sudah berakhir dengan bunyi s/ß, jadi untuk 'du' cukup tambah -t → 'heißt' (bukan heißst atau heißen).",
      },
    ],
  },
  {
    code: "1C",
    tabLabel: "1C • sein/sprech.",
    title: "Verb Khusus: sein & sprechen",
    ruleDescription:
      "Ada 2 pengecualian wajib di Bab 1: (1) Verb 'sein' bentuknya berubah total (ich bin, du bist, er/sie/das ist, Sie sind). (2) Verb 'sprechen' vokalnya berubah dari e → i pada du sprichst & er/sie spricht.",
    examples: [
      {
        sentence: "1. Ich bin Basong. / Das ist Lena.",
        highlight: "bin / ist",
        tag: "✓ sein khusus",
      },
      {
        sentence: "2. Du sprichst / Er spricht Deutsch.",
        highlight: "sprich-",
        tag: "✓ Vokal e → i",
      },
      {
        sentence: "3. Du sprechst gut Deutsch.",
        highlight: "sprechst",
        tag: "✗ Jebakan Indo",
        isTrap: true,
      },
    ],
    questions: [
      {
        id: "1C-err-1",
        blockCode: "1C",
        type: "error",
        prompt: "Ketuk kata kerja yang salah vokal pada kalimat subjek 'du':",
        tokens: ["Welche Sprachen", "sprechst", "du", "?"],
        wrongTokenIndex: 1,
        fixOptions: ["sprichst", "spreche", "spricht"],
        correctFix: "sprichst",
        expectedAnswer: "Welche Sprachen sprichst du?",
        explanationId:
          "Verb 'sprechen' mengalami perubahan vokal e → i pada 'du' dan 'er/sie': 'du sprichst', bukan 'du sprechst'.",
      },
      {
        id: "1C-scr-1",
        blockCode: "1C",
        type: "scramble",
        prompt: "Susun kalimat memperkenalkan teman secara formal:",
        chips: ["Herr", "ist", "Weber", "Das"],
        validAnswers: ["Das ist Herr Weber"],
        expectedAnswer: "Das ist Herr Weber",
        explanationId:
          "Untuk menunjuk/memperkenalkan seseorang gunakan 'Das' (posisi 1) + 'ist' (bentuk sein posisi 2) + 'Herr Weber'.",
      },
      {
        id: "1C-ctx-1",
        blockCode: "1C",
        type: "context",
        contextLabel: "Konteks: Menanyakan kabar resmi ke dosen/resepsionis",
        prompt: "Pilih pertanyaan kabar dan jawaban balik formal yang tepat:",
        options: [
          { text: "Wie geht es Ihnen? — Sehr gut, danke. Und Ihnen?", isCorrect: true },
          { text: "Wie geht's? — Gut, danke. Und dir?", isCorrect: false },
        ],
        expectedAnswer: "Wie geht es Ihnen? — Sehr gut, danke. Und Ihnen?",
        explanationId:
          "Versi formal selalu memakai 'Ihnen' (Wie geht es Ihnen? / Und Ihnen?), sedangkan santai memakai 'dir'.",
      },
      {
        id: "1C-err-2",
        blockCode: "1C",
        type: "error",
        prompt: "Ketuk bentuk kata kerja 'sein' yang salah berikut ini:",
        tokens: ["Hallo!", "Ich", "bist", "Basong."],
        wrongTokenIndex: 2,
        fixOptions: ["bin", "ist", "sind"],
        correctFix: "bin",
        expectedAnswer: "Hallo! Ich bin Basong.",
        explanationId:
          "Pasangan 'sein' untuk 'ich' adalah 'bin'. 'bist' hanya dipakai untuk subjek 'du'.",
      },
      {
        id: "1C-scr-2",
        blockCode: "1C",
        type: "scramble",
        prompt: "Susun kalimat: Dia (laki-laki) berbicara bahasa Indonesia dan sedikit bahasa Jerman.",
        chips: ["Er", "Deutsch", "spricht", "Indonesisch", "und ein bisschen"],
        validAnswers: [
          "Er spricht Indonesisch und ein bisschen Deutsch",
          "Er spricht Deutsch und ein bisschen Indonesisch",
        ],
        expectedAnswer: "Er spricht Indonesisch und ein bisschen Deutsch",
        explanationId:
          "Untuk 'er', vokal sprechen berubah e → i dan berakhiran -t: 'Er spricht'.",
      },
      {
        id: "1C-ctx-2",
        blockCode: "1C",
        type: "context",
        contextLabel: "Konteks: Menanyakan apakah teman baru adalah mahasiswa",
        prompt: "Pilih bentuk 'sein' yang tepat untuk subjek 'du':",
        options: [
          { text: "Bist du neu hier?", isCorrect: true },
          { text: "Sind du neu hier?", isCorrect: false },
        ],
        expectedAnswer: "Bist du neu hier?",
        explanationId:
          "Subjek 'du' memakai 'bist', sedangkan 'sind' dipakai untuk 'Sie' (formal) atau plural.",
      },
      {
        id: "1C-err-3",
        blockCode: "1C",
        type: "error",
        prompt: "Ketuk kesalahan perubahan vokal pada subjek 'sie' (dia perempuan):",
        tokens: ["Sie", "sprecht", "sehr gut", "Englisch."],
        wrongTokenIndex: 1,
        fixOptions: ["spricht", "sprichst", "sprechen"],
        correctFix: "spricht",
        expectedAnswer: "Sie spricht sehr gut Englisch.",
        explanationId:
          "Untuk 'sie' (dia perempuan / tunggal) kata kerja sprechen berubah menjadi 'spricht'.",
      },
    ],
  },
];

export interface CoreFrame {
  id: string;
  number: string;
  functionLabel: string;
  casual: string;
  formal: string;
  meaningId: string;
  intonationMarked: string;
  phoneticTip: string;
  slotOptions: string[];
  audioTriggerQuestionDe: string;
  audioTriggerHintId: string;
  audioTriggerExpectedDesc: string;
  grammarRuleRef: string;
}

export const BAB1_CORE_FRAMES: CoreFrame[] = [
  {
    id: "F01",
    number: "Frame #01",
    functionLabel: "Sapa & Pamit",
    casual: "Hallo! / Tschüss!",
    formal: "Guten Tag! / Auf Wiedersehen!",
    meaningId: "Halo! / Sampai jumpa! (Santai vs Formal)",
    intonationMarked: "Gu-ten TAG! Auf WIE-der-se-hen!",
    phoneticTip:
      "Pada 'Tschüss', 'tsch' dibaca 'c' tebal dan 'ü' bibir monyong ucap 'i'. Pada 'Wiedersehen', 'W' dibaca 'V' dan 'ie' dibaca 'i' panjang.",
    slotOptions: ["Guten Morgen!", "Guten Abend!", "Bis bald!"],
    audioTriggerQuestionDe: "Guten Tag! Wie geht es Ihnen?",
    audioTriggerHintId: "Balas sapaan formal + kabar baik.",
    audioTriggerExpectedDesc: "Menyapa balik dengan 'Guten Tag!' atau menjawab kabar formal.",
    grammarRuleRef: "Register du vs Sie",
  },
  {
    id: "F02",
    number: "Frame #02",
    functionLabel: "Tanya Kabar",
    casual: "Wie geht's?",
    formal: "Wie geht es Ihnen?",
    meaningId: "Apa kabar?",
    intonationMarked: "Wie GEHT es Ih-nen?",
    phoneticTip:
      "'W' di 'Wie' dibaca 'V' (Vi), 'ie' dibaca 'i' panjang, dan huruf 'h' di 'geht' serta 'Ihnen' tidak dibaca (hanya memanjangkan vokal).",
    slotOptions: ["Wie geht's dir?", "Alles gut?"],
    audioTriggerQuestionDe: "Hallo! Alles klar? Wie geht's?",
    audioTriggerHintId: "Jawab kabar santai dan tanya balik.",
    audioTriggerExpectedDesc: "Menjawab 'Gut, danke. Und dir?' atau 'Mir geht es gut, danke.'",
    grammarRuleRef: "V2: Wie (1) + geht (2)",
  },
  {
    id: "F03",
    number: "Frame #03",
    functionLabel: "Jawab Kabar",
    casual: "Gut, danke. Und dir?",
    formal: "Sehr gut, danke. Und Ihnen?",
    meaningId: "Baik, terima kasih. Dan kamu / Anda?",
    intonationMarked: "Sehr GUT, dan-ke. Und IH-nen?",
    phoneticTip:
      "Bunyi 'S' di awal 'Sehr' dibaca berdengung seperti 'Z' (Zehr), sedangkan 'danke' diucapkan tegas tanpa vokal tambahan.",
    slotOptions: ["Es geht.", "Nicht schlecht, danke.", "Super, danke!"],
    audioTriggerQuestionDe: "Wie geht es Ihnen heute?",
    audioTriggerHintId: "Jawab kabar sangat baik & tanya balik ke lawan bicara formal.",
    audioTriggerExpectedDesc: "Menjawab 'Sehr gut, danke. Und Ihnen?' atau 'Gut, danke. Und Ihnen?'",
    grammarRuleRef: "Und dir? (du) vs Und Ihnen? (Sie)",
  },
  {
    id: "F04",
    number: "Frame #04",
    functionLabel: "Tanya Nama",
    casual: "Wie heißt du?",
    formal: "Wie heißen Sie?",
    meaningId: "Siapa namamu / nama Anda?",
    intonationMarked: "Wie HEI-ßen Sie?",
    phoneticTip:
      "Kombinasi 'ei' dibaca 'ai' (hai-sen), huruf 'ß' dibaca 's' tajam, dan 'Sie' dibaca 'Zi'.",
    slotOptions: ["Wie ist dein Name?", "Wie ist Ihr Name?"],
    audioTriggerQuestionDe: "Guten Tag! Willkommen im Kurs. Wie heißen Sie?",
    audioTriggerHintId: "Sebutkan nama kamu secara lengkap atau formal.",
    audioTriggerExpectedDesc: "Menjawab 'Ich heiße [Nama].' atau 'Mein Name ist [Nama].'",
    grammarRuleRef: "Konjugasi heißen: heißt (du) vs heißen (Sie)",
  },
  {
    id: "F05",
    number: "Frame #05",
    functionLabel: "Sebut Nama",
    casual: "Ich heiße Basong. / Ich bin Basong.",
    formal: "Mein Name ist Basong Pratama.",
    meaningId: "Nama saya ... / Saya ...",
    intonationMarked: "Ich HEI-ße Ba-song.",
    phoneticTip:
      "'Ich' menggunakan bunyi 'ch' lembut (seperti desis kucing 'ikh' dari langit-langit mulut, bukan 'ik' atau 'isy' kasar).",
    slotOptions: ["Ich bin ...", "Mein Vorname ist ...", "Mein Nachname ist ..."],
    audioTriggerQuestionDe: "Hallo, ich bin Lena! Und wie heißt du?",
    audioTriggerHintId: "Sebutkan namamu dengan santai.",
    audioTriggerExpectedDesc: "Menjawab 'Hallo Lena, ich heiße ...' atau 'Ich bin ...'",
    grammarRuleRef: "Verb khusus sein (ich bin) & V2",
  },
  {
    id: "F06",
    number: "Frame #06",
    functionLabel: "Kenalin Orang",
    casual: "Das ist Lena.",
    formal: "Das ist Herr Weber.",
    meaningId: "Ini ... / Ini Tuan/Nyonya ...",
    intonationMarked: "Das ist HERR We-ber.",
    phoneticTip:
      "Pada 'Frau', 'au' dibaca bulat seperti 'au' pada 'harimau'. Pada 'Herr', huruf 'r' ganda diucapkan pendek.",
    slotOptions: ["Das ist meine Freundin ...", "Das ist Frau Müller."],
    audioTriggerQuestionDe: "Entschuldigung, wer ist das da drüben?",
    audioTriggerHintId: "Perkenalkan seseorang (misal: Das ist Herr Weber / Das ist Lena).",
    audioTriggerExpectedDesc: "Menjawab dengan pola 'Das ist [Nama / Herr/Frau Nama].'",
    grammarRuleRef: "Verb sein (das ist)",
  },
  {
    id: "F07",
    number: "Frame #07",
    functionLabel: "Tanya Asal",
    casual: "Woher kommst du?",
    formal: "Woher kommen Sie?",
    meaningId: "Dari mana asalmu / asal Anda?",
    intonationMarked: "Wo-HER kom-men Sie?",
    phoneticTip:
      "Huruf 'W' selalu dibaca 'V' (Vo-her), jangan dibaca 'W' seperti bahasa Inggris. Tekanan kata jatuh pada suku kata 'HER'.",
    slotOptions: ["Wo wohnst du?", "Woher kommt er?"],
    audioTriggerQuestionDe: "Woher kommen Sie?",
    audioTriggerHintId: "Jawab asal negara atau kotamu.",
    audioTriggerExpectedDesc: "Menjawab 'Ich komme aus Indonesien / Jakarta / Bandung.'",
    grammarRuleRef: "V2: Woher (1) + kommen (2) + Sie (3)",
  },
  {
    id: "F08",
    number: "Frame #08",
    functionLabel: "Jawab Asal",
    casual: "Ich komme aus Indonesien.",
    formal: "Ich komme aus Indonesien.",
    meaningId: "Saya berasal dari Indonesia.",
    intonationMarked: "Ich KOM-me aus In-do-NE-sien.",
    phoneticTip:
      "Preposisi 'aus' dibaca 'aus', dan 'Indonesien' dibaca 'In-do-ne-zi-en' (s di tengah dibaca lembut 'z').",
    slotOptions: ["Jakarta", "Bandung", "Deutschland", "Österreich", "der Schweiz"],
    audioTriggerQuestionDe: "Kommst du aus Deutschland?",
    audioTriggerHintId: "Jawab bahwa kamu berasal dari Indonesia / kotamu.",
    audioTriggerExpectedDesc: "Menjawab 'Nein, ich komme aus Indonesien.' atau 'Ich komme aus ...'",
    grammarRuleRef: "Konjugasi kommen (-e, -st, -t, -en)",
  },
  {
    id: "F09",
    number: "Frame #09",
    functionLabel: "Tanya Bahasa",
    casual: "Welche Sprachen sprichst du?",
    formal: "Welche Sprachen sprechen Sie?",
    meaningId: "Bahasa apa saja yang kamu / Anda kuasai?",
    intonationMarked: "WEL-che SPRA-chen spre-chen Sie?",
    phoneticTip:
      "Awalan 'sp' di 'Sprachen' & 'sprechen' dibaca 'shp' (Shpra-khen), lalu 'ch' setelah a dibaca agak dalam dari tenggorokan.",
    slotOptions: ["Sprichst du Deutsch?", "Sprechen Sie Englisch?"],
    audioTriggerQuestionDe: "Welche Sprachen sprechen Sie?",
    audioTriggerHintId: "Sebutkan bahasa yang kamu kuasai (mis. Indonesisch, Englisch, ein bisschen Deutsch).",
    audioTriggerExpectedDesc: "Menjawab 'Ich spreche Indonesisch und ein bisschen Deutsch.'",
    grammarRuleRef: "Perubahan vokal sprechen (sprichst / spricht)",
  },
  {
    id: "F10",
    number: "Frame #10",
    functionLabel: "Jawab Bahasa",
    casual: "Ich spreche Indonesisch und ein bisschen Deutsch.",
    formal: "Ich spreche Indonesisch und ein bisschen Deutsch.",
    meaningId: "Saya berbicara bahasa Indonesia dan sedikit bahasa Jerman.",
    intonationMarked: "Ich SPRE-che In-do-NE-sisch und ein BISS-chen DEUTSCH.",
    phoneticTip:
      "Fokus bunyi 'ch' lembut di 'ich/spreche/bisschen' dan 'eu' di 'Deutsch' yang dibaca 'oi' (Doitsh).",
    slotOptions: ["Indonesisch", "Englisch", "Deutsch", "sehr gut"],
    audioTriggerQuestionDe: "Sprichst du schon Deutsch?",
    audioTriggerHintId: "Jawab kamu bisa sedikit bahasa Jerman.",
    audioTriggerExpectedDesc: "Menjawab 'Ja, ich spreche ein bisschen Deutsch.'",
    grammarRuleRef: "ich spreche (-e) + posisi V2",
  },
  {
    id: "F11",
    number: "Frame #11",
    functionLabel: "Minta Eja",
    casual: "Wie schreibt man das? Buchstabier bitte.",
    formal: "Wie schreibt man das? Buchstabieren Sie bitte.",
    meaningId: "Bagaimana cara menulisnya? Tolong eja.",
    intonationMarked: "Wie SCHREIBT man das? Buch-sta-BIE-ren Sie bit-te.",
    phoneticTip:
      "'sch' selalu dibaca 'sy' (syraibt), dan 'ch' di 'Buchstabieren' dibaca tegas di belakang mulut (Bukh-shta-bi-ren).",
    slotOptions: ["Können Sie das buchstabieren?", "Noch einmal, bitte."],
    audioTriggerQuestionDe: "Entschuldigung, wie schreibt man ‚Jakarta‘?",
    audioTriggerHintId: "Eja kata Jakarta dalam bahasa Jerman atau jawab J-A-K-A-R-T-A.",
    audioTriggerExpectedDesc: "Mengeja huruf demi huruf J-A-K-A-R-T-A.",
    grammarRuleRef: "Alfabet A–Z, Ä, Ö, Ü, ß",
  },
  {
    id: "F12",
    number: "Frame #12",
    functionLabel: "Tanya No. HP",
    casual: "Wie ist deine Telefonnummer?",
    formal: "Wie ist Ihre Telefonnummer?",
    meaningId: "Berapa nomor teleponmu / telepon Anda?",
    intonationMarked: "Wie ist IH-re Te-le-FON-num-mer?",
    phoneticTip:
      "Jangan tertukar: 'deine' (punyamu, santai) vs 'Ihre' (punya Anda, formal). Angka 'zwei' dibaca 'tsvai' & 'sechs' dibaca 'zeks'.",
    slotOptions: ["Meine Telefonnummer ist ...", "Meine Handynummer ist ..."],
    audioTriggerQuestionDe: "Wie ist Ihre Telefonnummer, bitte?",
    audioTriggerHintId: "Jawab dengan 'Meine Telefonnummer ist ...' + angka dalam bahasa Jerman.",
    audioTriggerExpectedDesc: "Menjawab 'Meine Telefonnummer ist ...' disertai angka.",
    grammarRuleRef: "Angka 0–20 & deine vs Ihre",
  },
];

export interface Stage2DrillItem {
  id: string;
  frameId: string;
  tier: 1 | 2 | 3;
  caption: string;
  anchorText?: string;
  instruction: string;
  expectedAnswer: string;
  acceptedVariants?: string[];
  hint: string;
  grammarFocus: string;
}

export const BAB1_DRILL_BANK: Stage2DrillItem[] = [
  // ===== TIER 1: GUIDED SLOT SWAP =====
  {
    id: "T1-01",
    frameId: "F01",
    tier: 1,
    caption: "Kalimat Awal (Santai)",
    anchorText: "Hallo! Tschüss!",
    instruction: "Ubah ke versi formal untuk resepsionis kantor",
    expectedAnswer: "Guten Tag! Auf Wiedersehen!",
    acceptedVariants: ["Guten Tag, Auf Wiedersehen"],
    hint: "Sapaan formal siang hari = Guten Tag!, pamit formal = Auf Wiedersehen!",
    grammarFocus: "Register du vs Sie",
  },
  {
    id: "T1-02",
    frameId: "F02",
    tier: 1,
    caption: "Kalimat Awal (Santai)",
    anchorText: "Wie geht's?",
    instruction: "Ubah menjadi pertanyaan kabar formal (kepada bos/Sie)",
    expectedAnswer: "Wie geht es Ihnen?",
    hint: "Gunakan bentuk lengkap dengan 'es' dan kata ganti formal 'Ihnen'.",
    grammarFocus: "Formal Ihnen",
  },
  {
    id: "T1-03",
    frameId: "F03",
    tier: 1,
    caption: "Kalimat Awal (Formal)",
    anchorText: "Sehr gut, danke. Und Ihnen?",
    instruction: "Ubah menjadi versi santai untuk teman sekelas",
    expectedAnswer: "Gut, danke. Und dir?",
    acceptedVariants: ["Sehr gut, danke. Und dir?"],
    hint: "Ganti 'Ihnen' menjadi 'dir' untuk lawan bicara santai.",
    grammarFocus: "Und dir? vs Und Ihnen?",
  },
  {
    id: "T1-04",
    frameId: "F04",
    tier: 1,
    caption: "Kalimat Awal (Santai)",
    anchorText: "Wie heißt du?",
    instruction: "Ubah subjek menjadi formal 'Sie' (Anda)",
    expectedAnswer: "Wie heißen Sie?",
    hint: "Subjek 'Sie' memakai akhiran -en pada kata kerja heißen.",
    grammarFocus: "Konjugasi Sie (-en)",
  },
  {
    id: "T1-05",
    frameId: "F05",
    tier: 1,
    caption: "Kalimat Awal",
    anchorText: "Ich heiße Basong.",
    instruction: "Ganti subjek menjadi 'er' (dia laki-laki) dan nama menjadi 'Lukas'",
    expectedAnswer: "Er heißt Lukas.",
    hint: "Subjek 'er' pada heißen berakhiran -t → 'heißt'.",
    grammarFocus: "Konjugasi er (-t)",
  },
  {
    id: "T1-06",
    frameId: "F05",
    tier: 1,
    caption: "Kalimat Awal (sein)",
    anchorText: "Ich bin Basong.",
    instruction: "Ganti subjek menjadi 'du' (kamu) dan nama menjadi 'Lena'",
    expectedAnswer: "Du bist Lena.",
    hint: "Bentuk khusus 'sein' untuk subjek 'du' adalah 'bist'.",
    grammarFocus: "Verb sein (bist)",
  },
  {
    id: "T1-07",
    frameId: "F06",
    tier: 1,
    caption: "Kalimat Awal (Santai)",
    anchorText: "Das ist Lena.",
    instruction: "Ubah menjadi perkenalan formal untuk 'Tuan Weber'",
    expectedAnswer: "Das ist Herr Weber.",
    hint: "Tambahkan sapaan formal 'Herr' sebelum nama belakang.",
    grammarFocus: "Herr / Frau + sein",
  },
  {
    id: "T1-08",
    frameId: "F07",
    tier: 1,
    caption: "Kalimat Awal (Santai)",
    anchorText: "Woher kommst du?",
    instruction: "Ubah subjek menjadi 'Sie' (formal)",
    expectedAnswer: "Woher kommen Sie?",
    hint: "Pertahankan Woher di posisi 1, lalu ubah kata kerja ke 'kommen Sie'.",
    grammarFocus: "V2 + Sie (-en)",
  },
  {
    id: "T1-09",
    frameId: "F08",
    tier: 1,
    caption: "Kalimat Awal",
    anchorText: "Ich komme aus Bandung.",
    instruction: "Ganti subjek menjadi 'er' (dia laki-laki)",
    expectedAnswer: "Er kommt aus Bandung.",
    hint: "Subjek 'er' memakai akhiran -t pada kata kerja kommen → 'kommt'.",
    grammarFocus: "Konjugasi er (-t)",
  },
  {
    id: "T1-10",
    frameId: "F08",
    tier: 1,
    caption: "Kalimat Awal",
    anchorText: "Ich komme aus Indonesien.",
    instruction: "Ganti subjek menjadi 'sie' (dia perempuan) dan negara menjadi 'Österreich'",
    expectedAnswer: "Sie kommt aus Österreich.",
    hint: "'sie' (dia perempuan) memakai akhiran -t (kommt), jangan tertukar dengan Sie formal.",
    grammarFocus: "Konjugasi sie (-t)",
  },
  {
    id: "T1-11",
    frameId: "F09",
    tier: 1,
    caption: "Kalimat Awal (Formal)",
    anchorText: "Welche Sprachen sprechen Sie?",
    instruction: "Ubah subjek menjadi 'du' (santai)",
    expectedAnswer: "Welche Sprachen sprichst du?",
    hint: "Hati-hati! Vokal 'sprechen' berubah e → i pada 'du' menjadi 'sprichst'.",
    grammarFocus: "sprechen (e → i)",
  },
  {
    id: "T1-12",
    frameId: "F10",
    tier: 1,
    caption: "Kalimat Awal",
    anchorText: "Ich spreche Indonesisch und ein bisschen Deutsch.",
    instruction: "Ganti subjek menjadi 'er' (dia laki-laki)",
    expectedAnswer: "Er spricht Indonesisch und ein bisschen Deutsch.",
    hint: "Pada 'er', sprechen berubah menjadi 'spricht'.",
    grammarFocus: "sprechen (er spricht)",
  },
  {
    id: "T1-13",
    frameId: "F11",
    tier: 1,
    caption: "Kalimat Awal (Santai)",
    anchorText: "Wie schreibt man das? Buchstabier bitte.",
    instruction: "Ubah kalimat perintah eja menjadi versi formal (Sie)",
    expectedAnswer: "Wie schreibt man das? Buchstabieren Sie bitte.",
    hint: "Imperativ formal memakai bentuk 'Verb + Sie': 'Buchstabieren Sie bitte'.",
    grammarFocus: "Buchstabier vs Buchstabieren Sie",
  },
  {
    id: "T1-14",
    frameId: "F12",
    tier: 1,
    caption: "Kalimat Awal (Santai)",
    anchorText: "Wie ist deine Telefonnummer?",
    instruction: "Ubah menjadi versi formal (untuk atasan/resepsionis)",
    expectedAnswer: "Wie ist Ihre Telefonnummer?",
    hint: "Ganti kata ganti milik 'deine' menjadi 'Ihre' (huruf I kapital).",
    grammarFocus: "deine vs Ihre",
  },
  {
    id: "T1-15",
    frameId: "F07",
    tier: 1,
    caption: "Kalimat Awal",
    anchorText: "Woher kommst du?",
    instruction: "Ganti subjek menjadi 'sie' (dia perempuan)",
    expectedAnswer: "Woher kommt sie?",
    hint: "Kata kerja tetap di posisi 2 dengan akhiran -t → 'kommt'.",
    grammarFocus: "V2 + sie (-t)",
  },
  {
    id: "T1-16",
    frameId: "F04",
    tier: 1,
    caption: "Kalimat Awal",
    anchorText: "Wie heißen Sie?",
    instruction: "Ganti subjek menjadi 'er' (dia laki-laki)",
    expectedAnswer: "Wie heißt er?",
    hint: "Konjugasi heißen untuk 'er' adalah 'heißt'.",
    grammarFocus: "heißen (er heißt)",
  },

  // ===== TIER 2: MIXED BLIND TRANSLATION =====
  {
    id: "T2-01",
    frameId: "F01",
    tier: 2,
    caption: "Konteks: Bertemu staf kantor pagi/siang & berpamitan resmi",
    instruction: "Terjemahkan: 'Selamat siang! Sampai jumpa!' (formal)",
    expectedAnswer: "Guten Tag! Auf Wiedersehen!",
    hint: "Gunakan sapaan formal dan pamit resmi.",
    grammarFocus: "Sapa & Pamit Formal",
  },
  {
    id: "T2-02",
    frameId: "F02",
    tier: 2,
    caption: "Konteks: Bertanya kabar ke guru kursus",
    instruction: "Terjemahkan: 'Apa kabar Anda?' (formal)",
    expectedAnswer: "Wie geht es Ihnen?",
    hint: "Pola formal: Wie geht es Ihnen?",
    grammarFocus: "Tanya Kabar Formal",
  },
  {
    id: "T2-03",
    frameId: "F03",
    tier: 2,
    caption: "Konteks: Menjawab teman akrab",
    instruction: "Terjemahkan: 'Baik, terima kasih. Dan kamu?'",
    expectedAnswer: "Gut, danke. Und dir?",
    hint: "Versi santai memakai 'Und dir?'.",
    grammarFocus: "Jawab Kabar Santai",
  },
  {
    id: "T2-04",
    frameId: "F04",
    tier: 2,
    caption: "Konteks: Kenalan dengan orang baru di stasiun",
    instruction: "Terjemahkan: 'Siapa nama Anda?' (formal)",
    expectedAnswer: "Wie heißen Sie?",
    hint: "W-Frage 'Wie' + verb di posisi 2 + 'Sie'.",
    grammarFocus: "W-Frage + Sie",
  },
  {
    id: "T2-05",
    frameId: "F05",
    tier: 2,
    caption: "Konteks: Mengisi formulir / perkenalan formal",
    instruction: "Terjemahkan: 'Nama saya Basong.' (pakai Mein Name...)",
    expectedAnswer: "Mein Name ist Basong.",
    hint: "Gunakan 'Mein Name' di posisi 1 dan 'ist' di posisi 2.",
    grammarFocus: "sein + V2",
  },
  {
    id: "T2-06",
    frameId: "F06",
    tier: 2,
    caption: "Konteks: Memperkenalkan dosen wanita",
    instruction: "Terjemahkan: 'Ini Ibu Müller.'",
    expectedAnswer: "Das ist Frau Müller.",
    acceptedVariants: ["Das ist Frau Mueller"],
    hint: "Gunakan 'Das ist Frau ...'",
    grammarFocus: "Kenalin Orang Formal",
  },
  {
    id: "T2-07",
    frameId: "F07",
    tier: 2,
    caption: "Konteks: Mengobrol santai di kafe",
    instruction: "Terjemahkan: 'Dari mana asalmu?' (santai)",
    expectedAnswer: "Woher kommst du?",
    hint: "Woher (1) + kommst (2) + du (3).",
    grammarFocus: "V2 + Konjugasi du",
  },
  {
    id: "T2-08",
    frameId: "F08",
    tier: 2,
    caption: "Konteks: Menjelaskan asal teman laki-laki",
    instruction: "Terjemahkan: 'Dia (laki-laki) berasal dari Swiss.'",
    expectedAnswer: "Er kommt aus der Schweiz.",
    acceptedVariants: ["Er kommt aus Schweiz"],
    hint: "Negara Swiss dalam Jerman memakai artikel 'aus der Schweiz'.",
    grammarFocus: "Konjugasi er + Negara",
  },
  {
    id: "T2-09",
    frameId: "F09",
    tier: 2,
    caption: "Konteks: Menanyakan kemampuan bahasa ke teman",
    instruction: "Terjemahkan: 'Bahasa apa yang kamu kuasai?' (santai)",
    expectedAnswer: "Welche Sprachen sprichst du?",
    hint: "Welche Sprachen (1) + sprichst (2) + du (3).",
    grammarFocus: "sprechen + V2",
  },
  {
    id: "T2-10",
    frameId: "F10",
    tier: 2,
    caption: "Konteks: Menjelaskan kemampuan bahasa sendiri",
    instruction: "Terjemahkan: 'Saya berbicara bahasa Inggris dan sedikit bahasa Jerman.'",
    expectedAnswer: "Ich spreche Englisch und ein bisschen Deutsch.",
    hint: "Bahasa Inggris = Englisch, sedikit = ein bisschen.",
    grammarFocus: "ich spreche (-e)",
  },
  {
    id: "T2-11",
    frameId: "F11",
    tier: 2,
    caption: "Konteks: Resepsionis tidak menangkap ejaan namamu",
    instruction: "Terjemahkan: 'Bagaimana cara menulisnya? Tolong eja.' (formal)",
    expectedAnswer: "Wie schreibt man das? Buchstabieren Sie bitte.",
    hint: "Gabungkan 'Wie schreibt man das?' + 'Buchstabieren Sie bitte.'",
    grammarFocus: "Minta Eja Formal",
  },
  {
    id: "T2-12",
    frameId: "F12",
    tier: 2,
    caption: "Konteks: Bertukar nomor HP dengan teman",
    instruction: "Terjemahkan: 'Berapa nomor teleponmu?' (santai)",
    expectedAnswer: "Wie ist deine Telefonnummer?",
    hint: "Gunakan 'deine' (bukan Ihre) untuk teman.",
    grammarFocus: "Tanya No. HP Santai",
  },
  {
    id: "T2-13",
    frameId: "F05",
    tier: 2,
    caption: "Konteks: Menjawab pertanyaan siapa namamu",
    instruction: "Terjemahkan: 'Saya Lukas.' (pakai sein)",
    expectedAnswer: "Ich bin Lukas.",
    hint: "Bentuk sein untuk ich adalah 'bin'.",
    grammarFocus: "Verb sein (bin)",
  },
  {
    id: "T2-14",
    frameId: "F09",
    tier: 2,
    caption: "Konteks: Bertanya ke klien resmi",
    instruction: "Terjemahkan: 'Apakah Anda berbicara bahasa Jerman?' (formal)",
    expectedAnswer: "Sprechen Sie Deutsch?",
    hint: "Untuk pertanyaan Ya/Tidak, kata kerja berada di posisi 1 sebelum subjek Sie.",
    grammarFocus: "sprechen + Sie",
  },

  // ===== TIER 3: TWIST & TRAP DRILL =====
  {
    id: "T3-01",
    frameId: "F10",
    tier: 3,
    caption: "Jebakan 2 Aturan (Inversi V2 + sprechen du)",
    anchorText: "Hari ini kamu berbicara bahasa Jerman.",
    instruction: "Mulai kalimat dengan kata 'Heute' (Hari ini)!",
    expectedAnswer: "Heute sprichst du Deutsch.",
    hint: "Heute (posisi 1) → sprichst (posisi 2, ingat vokal e→i!) → du (posisi 3).",
    grammarFocus: "Inversi V2 + sprechen (du)",
  },
  {
    id: "T3-02",
    frameId: "F08",
    tier: 3,
    caption: "Jebakan 2 Aturan (Inversi Tempat + kommen er)",
    anchorText: "Dia (laki-laki) berasal dari Bandung.",
    instruction: "Mulai kalimat dengan 'Aus Bandung' (Dari Bandung)!",
    expectedAnswer: "Aus Bandung kommt er.",
    hint: "Aus Bandung (posisi 1) → kommt (posisi 2, akhiran -t) → er (posisi 3).",
    grammarFocus: "Inversi V2 + er (-t)",
  },
  {
    id: "T3-03",
    frameId: "F09",
    tier: 3,
    caption: "Jebakan 2 Aturan (W-Frage + sprechen er)",
    anchorText: "Bahasa apa yang dia (laki-laki) bicarakan?",
    instruction: "Terjemahkan dengan subjek 'er' + hukum V2!",
    expectedAnswer: "Welche Sprachen spricht er?",
    hint: "Welche Sprachen (posisi 1) → spricht (posisi 2) → er (posisi 3).",
    grammarFocus: "W-Frage + spricht er",
  },
  {
    id: "T3-04",
    frameId: "F04",
    tier: 3,
    caption: "Jebakan Konteks + V2",
    anchorText: "Permisi, siapa nama Anda? (ke petugas)",
    instruction: "Gabungkan 'Entschuldigung,' lalu tanya nama secara formal!",
    expectedAnswer: "Entschuldigung, wie heißen Sie?",
    hint: "Setelah koma, W-Frage tetap menaruh verb 'heißen' di posisi ke-2 sebelum 'Sie'.",
    grammarFocus: "V2 + Formal Sie",
  },
  {
    id: "T3-05",
    frameId: "F05",
    tier: 3,
    caption: "Jebakan Konteks + sein (du vs Sie)",
    anchorText: "Apakah kamu baru di sini? Dan siapa namamu?",
    instruction: "Terjemahkan ke Jerman (santai, pakai sein + heißen)!",
    expectedAnswer: "Bist du neu hier? Und wie heißt du?",
    acceptedVariants: ["Bist du neu hier? Wie heißt du?"],
    hint: "du → bist, dan heißen untuk du cukup 'heißt' (tanpa s tambahan).",
    grammarFocus: "sein (bist) + heißt du",
  },
  {
    id: "T3-06",
    frameId: "F06",
    tier: 3,
    caption: "Jebakan Perkenalan + Asal",
    anchorText: "Ini Ibu Weber. Beliau berasal dari Jerman.",
    instruction: "Terjemahkan dengan 'Das ist...' dan 'Sie...'!",
    expectedAnswer: "Das ist Frau Weber. Sie kommt aus Deutschland.",
    hint: "'Sie' di kalimat kedua berarti 'dia perempuan' (tunggal), jadi kata kerjanya 'kommt' (-t), BUKAN 'kommen'!",
    grammarFocus: "Das ist + sie kommt (tunggal)",
  },
  {
    id: "T3-07",
    frameId: "F07",
    tier: 3,
    caption: "Jebakan Subjek Terbalik (er vs Sie)",
    anchorText: "Dari mana asalnya (dia laki-laki) dan dari mana asal Anda?",
    instruction: "Terjemahkan kedua pertanyaan dengan tepat!",
    expectedAnswer: "Woher kommt er und woher kommen Sie?",
    acceptedVariants: ["Woher kommt er? Und woher kommen Sie?"],
    hint: "er → kommt, sedangkan Sie formal → kommen. Keduanya wajib di posisi ke-2 setelah Woher.",
    grammarFocus: "V2 + er (-t) vs Sie (-en)",
  },
  {
    id: "T3-08",
    frameId: "F11",
    tier: 3,
    caption: "Jebakan Register + Eja",
    anchorText: "Maaf, bagaimana cara menulisnya? Tolong Anda eja.",
    instruction: "Mulai dengan 'Entschuldigung,' dalam mode formal!",
    expectedAnswer: "Entschuldigung, wie schreibt man das? Buchstabieren Sie bitte.",
    hint: "Gunakan 'wie schreibt man das?' dan 'Buchstabieren Sie bitte.'",
    grammarFocus: "Formal Curveball Response",
  },
  {
    id: "T3-09",
    frameId: "F12",
    tier: 3,
    caption: "Jebakan Angka + sein + Formal",
    anchorText: "Nomor telepon saya adalah 0 1 7 6 (null eins sieben sechs).",
    instruction: "Terjemahkan bagian kalimat depannya + angka dalam digit atau kata!",
    expectedAnswer: "Meine Telefonnummer ist 0176.",
    acceptedVariants: [
      "Meine Telefonnummer ist 0 1 7 6",
      "Meine Telefonnummer ist null eins sieben sechs",
    ],
    hint: "Nomor telepon saya = Meine Telefonnummer ist ...",
    grammarFocus: "Telefonnummer + sein",
  },
  {
    id: "T3-10",
    frameId: "F02",
    tier: 3,
    caption: "Jebakan Sapaan + Kabar Formal",
    anchorText: "Selamat siang, Tuan Weber. Apa kabar Anda?",
    instruction: "Terjemahkan secara formal!",
    expectedAnswer: "Guten Tag, Herr Weber. Wie geht es Ihnen?",
    hint: "Jangan pakai 'Wie geht's?' ke Herr Weber!",
    grammarFocus: "Formal Register Consistency",
  },
  {
    id: "T3-11",
    frameId: "F03",
    tier: 3,
    caption: "Jebakan Jawab Kabar + Tanya Balik (du vs Sie)",
    anchorText: "Sangat baik, terima kasih. Dan Anda?",
    instruction: "Terjemahkan dengan penekanan formal yang benar!",
    expectedAnswer: "Sehr gut, danke. Und Ihnen?",
    hint: "Formal = Und Ihnen? (bukan Und dir? atau Und Sie?).",
    grammarFocus: "Und Ihnen? (Dativ Sie)",
  },
  {
    id: "T3-12",
    frameId: "F01",
    tier: 3,
    caption: "Jebakan Kontras Pamit",
    anchorText: "Sampai jumpa, Lena! Selamat tinggal, Tuan Weber!",
    instruction: "Terjemahkan keduanya: Lena (santai) & Herr Weber (formal)!",
    expectedAnswer: "Tschüss, Lena! Auf Wiedersehen, Herr Weber!",
    acceptedVariants: ["Tschüss Lena! Auf Wiedersehen Herr Weber!"],
    hint: "Santai = Tschüss, Formal = Auf Wiedersehen.",
    grammarFocus: "Tschüss vs Auf Wiedersehen",
  },
];

export interface DictationItem {
  id: string;
  category: "spelling" | "number";
  label: string;
  ttsScript: string;
  expectedAnswer: string;
  displayAnswer: string;
  hintId: string;
}

export const BAB1_MINI_DICTATION: DictationItem[] = [
  {
    id: "D01",
    category: "spelling",
    label: "Dikte Ejaan #1",
    ttsScript: "M... Ü... L... L... E... R",
    expectedAnswer: "MÜLLER",
    displayAnswer: "M-Ü-L-L-E-R",
    hintId: "Nama keluarga Jerman umum, mengandung huruf Umlaut Ü.",
  },
  {
    id: "D02",
    category: "spelling",
    label: "Dikte Ejaan #2",
    ttsScript: "W... E... B... E... R",
    expectedAnswer: "WEBER",
    displayAnswer: "W-E-B-E-R",
    hintId: "Hati-hati: huruf W dibaca 'Ve' dan E dibaca 'E'.",
  },
  {
    id: "D03",
    category: "spelling",
    label: "Dikte Ejaan #3",
    ttsScript: "V... O... G... E... L",
    expectedAnswer: "VOGEL",
    displayAnswer: "V-O-G-E-L",
    hintId: "Hati-hati: huruf V dalam alfabet Jerman dibaca 'Fau'!",
  },
  {
    id: "D04",
    category: "spelling",
    label: "Dikte Ejaan #4",
    ttsScript: "B... A... S... O... N... G",
    expectedAnswer: "BASONG",
    displayAnswer: "B-A-S-O-N-G",
    hintId: "Ejaan nama sendiri dalam alfabet Jerman.",
  },
  {
    id: "D05",
    category: "spelling",
    label: "Dikte Ejaan #5",
    ttsScript: "J... A... K... A... R... T... A",
    expectedAnswer: "JAKARTA",
    displayAnswer: "J-A-K-A-R-T-A",
    hintId: "Hati-hati: huruf J dalam bahasa Jerman dibaca 'Yot'!",
  },
  {
    id: "D06",
    category: "number",
    label: "Dikte Angka #1",
    ttsScript: "null, eins, sieben, sechs, vier, acht, zwei, neun",
    expectedAnswer: "01764829",
    displayAnswer: "0176 4829",
    hintId: "Nomor telepon 8 digit (sechs = 6, zwei = 2).",
  },
  {
    id: "D07",
    category: "number",
    label: "Dikte Angka #2",
    ttsScript: "vierzehn, sieben, neunzehn",
    expectedAnswer: "14719",
    displayAnswer: "14 - 7 - 19",
    hintId: "Kombinasi angka belasan (vierzehn = 14, neunzehn = 19).",
  },
  {
    id: "D08",
    category: "number",
    label: "Dikte Angka #3",
    ttsScript: "null, eins, fünf, zwei, dreizehn, acht",
    expectedAnswer: "0152138",
    displayAnswer: "0152 13 8",
    hintId: "fünf = 5, dreizehn = 13, acht = 8.",
  },
  {
    id: "D09",
    category: "number",
    label: "Dikte Angka #4",
    ttsScript: "zwölf, sechzehn, zwanzig",
    expectedAnswer: "121620",
    displayAnswer: "12 - 16 - 20",
    hintId: "zwölf = 12, sechzehn = 16 (tanpa s), zwanzig = 20.",
  },
  {
    id: "D10",
    category: "number",
    label: "Dikte Angka #5",
    ttsScript: "null, drei, null, neun, elf, achtzehn",
    expectedAnswer: "03091118",
    displayAnswer: "030 9 11 18",
    hintId: "elf = 11, achtzehn = 18.",
  },
];

export const BAB1_ALPHABET = [
  { letter: "A", sound: "a" },
  { letter: "B", sound: "be" },
  { letter: "C", sound: "tse" },
  { letter: "D", sound: "de" },
  { letter: "E", sound: "e" },
  { letter: "F", sound: "ef" },
  { letter: "G", sound: "ge" },
  { letter: "H", sound: "ha" },
  { letter: "I", sound: "i" },
  { letter: "J", sound: "yot" },
  { letter: "K", sound: "ka" },
  { letter: "L", sound: "el" },
  { letter: "M", sound: "em" },
  { letter: "N", sound: "en" },
  { letter: "O", sound: "o" },
  { letter: "P", sound: "pe" },
  { letter: "Q", sound: "ku" },
  { letter: "R", sound: "er" },
  { letter: "S", sound: "es" },
  { letter: "T", sound: "te" },
  { letter: "U", sound: "u" },
  { letter: "V", sound: "fau" },
  { letter: "W", sound: "ve" },
  { letter: "X", sound: "iks" },
  { letter: "Y", sound: "üpsilon" },
  { letter: "Z", sound: "tset" },
  { letter: "Ä", sound: "ä (e)" },
  { letter: "Ö", sound: "ö" },
  { letter: "Ü", sound: "ü" },
  { letter: "ß", sound: "es-tset" },
];

export const BAB1_NUMBERS_0_20 = [
  { num: 0, de: "null" },
  { num: 1, de: "eins" },
  { num: 2, de: "zwei" },
  { num: 3, de: "drei" },
  { num: 4, de: "vier" },
  { num: 5, de: "fünf" },
  { num: 6, de: "sechs" },
  { num: 7, de: "sieben" },
  { num: 8, de: "acht" },
  { num: 9, de: "neun" },
  { num: 10, de: "zehn" },
  { num: 11, de: "elf" },
  { num: 12, de: "zwölf" },
  { num: 13, de: "dreizehn" },
  { num: 14, de: "vierzehn" },
  { num: 15, de: "fünfzehn" },
  { num: 16, de: "sechzehn" },
  { num: 17, de: "siebzehn" },
  { num: 18, de: "achtzehn" },
  { num: 19, de: "neunzehn" },
  { num: 20, de: "zwanzig" },
];

export interface Stage4ScenarioConfig {
  id: "formal" | "casual";
  tabLabel: string;
  title: string;
  personaName: string;
  personaRole: string;
  register: "Sie" | "du";
  openingMessage: string;
  curveballPrompt: string;
  missions: { key: string; label: string; isCurveball?: boolean }[];
}

export const BAB1_STAGE4_SCENARIOS: Record<"formal" | "casual", Stage4ScenarioConfig> = {
  formal: {
    id: "formal",
    tabLabel: "1. Formal (Sie)",
    title: "Resepsionis Kursus",
    personaName: "Herr Weber",
    personaRole: "Herr Weber • Resepsionis",
    register: "Sie",
    openingMessage:
      "Guten Tag! Willkommen im Deutschkurs in Berlin. Ich bin Herr Weber. Wie heißen Sie, bitte?",
    curveballPrompt:
      "Entschuldigung, wie schreibt man Ihren Namen genau? Können Sie das bitte buchstabieren?",
    missions: [
      { key: "sapaan_nama", label: "Sapaan & Nama" },
      { key: "asal_bahasa", label: "Asal & Bahasa" },
      { key: "curveball_ejaan", label: "Eja Nama", isCurveball: true },
      { key: "nomor_telepon", label: "No. Telepon" },
    ],
  },
  casual: {
    id: "casual",
    tabLabel: "2. Santai (du)",
    title: "Kafe di Berlin",
    personaName: "Lena",
    personaRole: "Lena • Mahasiswa",
    register: "du",
    openingMessage:
      "Hallo! Ich bin Lena. Bist du neu hier im Kurs? Wie heißt du und woher kommst du?",
    curveballPrompt:
      "Cool! Entschuldigung, wie schreibt man deine Heimatstadt genau? Kannst du das kurz buchstabieren?",
    missions: [
      { key: "sapaan_kabar", label: "Sapaan & Kabar" },
      { key: "asal_bahasa", label: "Asal & Bahasa" },
      { key: "kenalin_ejaan", label: "Kenalin & Eja", isCurveball: true },
      { key: "nomor_telepon", label: "Tukar No. HP" },
    ],
  },
};
