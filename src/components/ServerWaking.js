import React, { useEffect, useState } from "react";
import { useUi } from "../context/UiContext";

/** A small notice while the (sleeping) server is slow to answer. */
export default function ServerWaking() {
  const { t } = useUi();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const onSlow = (e) => setSlow(Boolean(e.detail));
    window.addEventListener("jogaar:slow", onSlow);
    return () => window.removeEventListener("jogaar:slow", onSlow);
  }, []);
  if (!slow) return null;
  return (
    <div className="waking" role="status">
      <span className="spinner spinner--sm" aria-hidden="true" />
      <span>
        <strong>{t("waking.title")}</strong> {t("waking.text")}
      </span>
    </div>
  );
}
