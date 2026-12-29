import { useState, useRef } from "react";
import { checkStatement } from "./statementCompare";
export function language(lang: string) {
  return (en: string, hi: string, te: string) =>
    lang === "hi-IN" ? hi : lang === "te-IN" ? te : en;
}
export function AssistantStatement({
  lang,
  rows,
  url,
  symbol,
}: {
  lang: string;
  rows: string[][];
  url: string;
  symbol: string;
}) {
  const epoch = useRef(0);
  const file = useRef<HTMLInputElement>(null);
  const [result, set] = useState<ReturnType<typeof checkStatement> | null>(
    null,
  );
  const [error, fail] = useState(false),
    [busy, wait] = useState(false),
    [count, show] = useState(10);
  const t = language(lang);
  const clear = () => {
    epoch.current++;
    fail(false);
    set(null);
    show(10);
  };
  const compare = async () => {
    const selected = file.current?.files?.[0];
    clear();
    const version = epoch.current;
    wait(true);
    try {
      if (
        !selected ||
        !selected.size ||
        selected.size > 131072 ||
        !/[.](csv|txt|tsv)$/i.test(selected.name)
      )
        throw Error();
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await selected.arrayBuffer(),
      );
      if (version === epoch.current) set(checkStatement(text, rows));
    } catch {
      if (version === epoch.current) fail(true);
    } finally {
      if (file.current) file.current.value = "";
      wait(false);
    }
  };
  const matches = result?.checks.filter((c) => c.matches).length;
  return (
    <details
      className="statement-check"
      onToggle={(e) => {
        if (!e.currentTarget.open) {
          clear();
          if (file.current) file.current.value = "";
        }
      }}
    >
      <summary>
        {t(
          "Check a local statement",
          "स्थानीय विवरण जाँचें",
          "స్థానిక నివేదికను తనిఖీ చేయండి",
        )}
      </summary>
      <p>
        {symbol} ·{" "}
        {t(
          "Compare consolidated quarterly figures against Screener.in. Read in this tab only. Nothing is uploaded or saved.",
          "समेकित तिमाही आँकड़े Screener.in से मिलाएँ। फ़ाइल इसी टैब में पढ़ी जाती है। कुछ भी अपलोड या सहेजा नहीं जाता।",
          "ఏకీకృత త్రైమాసిక గణాంకాలను Screener.inతో పోల్చండి. ఈ ట్యాబ్‌లోనే చదువుతాం. ఫైల్‌ను అప్‌లోడ్ చేయము, నిల్వ చేయము.",
        )}
      </p>
      <small>
        {t(
          "Use the same units and row names as the source. First row lists quarters. Separate columns with tabs or commas and quote numbers containing commas.",
          "स्रोत के समान इकाइयाँ और पंक्ति नाम रखें। पहली पंक्ति में तिमाहियाँ लिखें। कॉलम टैब या अल्पविराम से अलग करें और अल्पविराम वाले अंक उद्धरण चिह्नों में रखें।",
          "మూలంలోని ప్రమాణాలు, వరుస పేర్లు వాడండి. మొదటి వరుసలో త్రైమాసికాలు ఉంచండి. ట్యాబ్ లేదా కామాతో విడదీయండి. కామా ఉన్న సంఖ్యలను కొటేషన్ గుర్తుల్లో ఉంచండి.",
        )}
      </small>
      <pre>
        {rows
          .slice(0, 2)
          .map((row) =>
            [row[0], ...row.slice(-2)].map((v) => JSON.stringify(v)).join(","),
          )
          .join("\n")}
      </pre>
      <label>
        {t("Quarterly statement", "तिमाही विवरण", "త్రైమాసిక నివేదిక")}
        <input
          aria-label={t("Quarterly statement", "तिमाही विवरण", "త్రైమాసిక నివేదిక")}
          type="file"
          ref={file}
          accept=".csv,.txt,.tsv"
          disabled={busy}
          onChange={clear}
        />
      </label>
      <small>UTF-8 · CSV / TSV / TXT · 128 KB</small>
      <div className="flexrow">
        <button className="primary" disabled={busy} onClick={compare}>
          {t("Check figures", "आँकड़े जाँचें", "గణాంకాలు తనిఖీ చేయండి")}
        </button>
        <a href={url} target="_blank" rel="noreferrer">
          Screener.in ↗
        </a>
      </div>
      {error && (
        <small role="alert">
          {t(
            "Check the file size, format, labels and quarter names.",
            "फ़ाइल आकार, प्रारूप, पंक्तियाँ और तिमाहियाँ जाँचें।",
            "ఫైల్ పరిమాణం, ఫార్మాట్, పేర్లు, త్రైమాసికాలు తనిఖీ చేయండి.",
          )}
        </small>
      )}
      {result && (
        <>
          <div className="flexrow">
            <strong role="status">
              {matches} / {result.checks.length} {t("match", "मिले", "సరిపోలాయి")} ·{" "}
              {result.skipped} {t("skipped", "छूटे", "వదిలినవి")}
            </strong>
            <button onClick={clear}>
              {t("Clear figures", "हटाएँ", "తొలగించండి")}
            </button>
          </div>
          {result.checks.slice(0, count).map((c, i) => (
            <div className="record" key={i}>
              <span>
                {c.metric}
                <small>{c.quarter}</small>
              </span>
              <div>
                <em className={c.matches ? "" : "loss"}>
                  {c.matches ? "✓" : "≠"} {c.source}
                </em>
                {!c.matches && (
                  <small>
                    {t("File", "फ़ाइल", "ఫైల్")} · {c.given}
                  </small>
                )}
              </div>
            </div>
          ))}
          {count < result.checks.length && (
            <button onClick={() => show(count + 20)}>
              {t("Show more", "और दिखाएँ", "మరిన్ని చూపండి")}
            </button>
          )}
        </>
      )}
    </details>
  );
}
