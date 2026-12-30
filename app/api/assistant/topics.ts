export const topics = {
  day: "Daily close, price and change",
  peers: "Daily rank in the tracked basket",
  trend: "Chart trend, 5 and 20 session returns and moving average",
  range: "Trading range and drawdown from the 20 session high",
  volume: "Trading volume relative to previous 20 sessions",
  income: "Quarterly report, sales or revenue",
  profit: "Quarterly report, net profit and earnings per share",
  costs: "Quarterly report, expenses and interest",
};
export type Topic = keyof typeof topics;
export const isTopic = (v: unknown): v is Topic =>
  typeof v === "string" && Object.hasOwn(topics, v);

export function matchTopics(text: string): Topic[] {
  if (
    /\b(buy|sell|order|forecast|predict|advice|purchase|target|hold|invest)\b|खरीद|बेच|కొనాలి|కొనాలా|కొనవచ్చా|కొనుగోలు|అమ్మాలి|అమ్మాలా|సలహా|అంచనా|सलाह|भविष्य/iu.test(
      text,
    )
  )
    return [];
  const labels: Record<Topic, RegExp> = {
    day: /chang|today|price|daily|close|आज|भाव|कीमत|बदल|ముగింపు|ధర|ఈరోజు|మార్పు|మారి/iu,
    peers: /compar|rank|peer|तुलना|रैंक|పోల్చ|ర్యాంక్/iu,
    trend:
      /chart|trend|average|sma|return|momentum|रुझान|चार्ट|औसत|చార్ట్|ధోరణి|సగటు|రాబడి|రిటర్న్|रिटर्न/iu,
    range:
      /range|drawdown|high|low|दायरा|गिरावट|उच्चतम|न्यूनतम|పరిధి|గరిష్ఠ|కనిష్ఠ/iu,
    volume: /volume|activity|मात्रा|वॉल्यूम|వాల్యూమ్|పరిమాణం/iu,
    income:
      /report|quarter|sales|revenue|result|तिमाही|बिक्री|परिणाम|ఆదాయం|అమ్మకాలు|త్రైమాసిక|ఫలితాలు/iu,
    profit:
      /report|quarter|profit|earnings|eps|result|तिमाही|लाभ|मुनाफा|ईपीएस|परिणाम|లాభ|త్రైమాసిక|ఫలితాలు|నెట్\s+ప్రాఫిట్/iu,
    costs: /cost|expense|interest|ब्याज|खर्च|వ్యయ|ఖర్చు|వడ్డీ/iu,
  };
  return Object.keys(labels)
    .filter(isTopic)
    .filter((k) => labels[k].test(text))
    .slice(0, 3);
}
