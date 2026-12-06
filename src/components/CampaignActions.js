import React, { useEffect, useRef, useState } from "react";
import { useHistory, useLocation } from "react-router-dom";
import { HiHeart, HiOutlineHeart, HiShare, HiLink } from "react-icons/hi";
import { FaFacebookF, FaWhatsapp } from "react-icons/fa";
import { useAuth } from "../context/AuthContext";
import { useUi } from "../context/UiContext";

/** Heart button that saves a campaign to the user's list. */
export function SaveButton({ campaignId, variant = "icon" }) {
  const { user, savedIds, toggleSaved } = useAuth();
  const { toast, t, tErr } = useUi();
  const history = useHistory();
  const location = useLocation();
  const saved = savedIds.includes(campaignId);

  const onClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast(t("toast.loginToSave"), "info");
      history.push({ pathname: "/login", state: { from: location } });
      return;
    }
    try {
      const now = await toggleSaved(campaignId);
      toast(now ? t("toast.saved") : t("toast.unsaved"), now ? "success" : "info");
    } catch (err) {
      toast(tErr(err.message), "error");
    }
  };

  const label = saved ? t("card.unsave") : t("card.save");
  if (variant === "icon") {
    return (
      <button
        className={`save-btn ${saved ? "is-saved" : ""}`}
        onClick={onClick}
        aria-label={label}
        aria-pressed={saved}
        title={label}
      >
        {saved ? <HiHeart /> : <HiOutlineHeart />}
      </button>
    );
  }
  return (
    <button className={`btn btn--outline btn--sm ${saved ? "is-saved" : ""}`} onClick={onClick} aria-pressed={saved}>
      {saved ? <HiHeart /> : <HiOutlineHeart />}
      {saved ? t("card.savedBtn") : t("card.saveBtn")}
    </button>
  );
}

/**
 * On phones, opens the system share sheet. Elsewhere, shows a small menu:
 * WhatsApp, Facebook and "copy link" (the most common ways to share in Bangladesh).
 */
export function ShareButton({ title }) {
  const { toast, t } = useUi();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const url = typeof window !== "undefined" ? window.location.href.split("?")[0] : "";
  const text = t("card.shareText", { title });

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const onClick = async () => {
    const mobile = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (navigator.share && mobile) {
      try {
        await navigator.share({ title, text, url });
      } catch (_) {
        /* cancelled */
      }
      return;
    }
    setOpen((o) => !o);
  };

  const copy = async () => {
    setOpen(false);
    try {
      await navigator.clipboard.writeText(url);
      toast(t("toast.linkCopied"));
    } catch (_) {
      toast(t("toast.copyFailed"), "error");
    }
  };

  const enc = encodeURIComponent;
  return (
    <div className="share" ref={ref}>
      <button className="btn btn--outline btn--sm" onClick={onClick} aria-haspopup="menu" aria-expanded={open}>
        <HiShare /> {t("card.share")}
      </button>
      {open && (
        <div className="share__menu" role="menu">
          <a role="menuitem" href={`https://wa.me/?text=${enc(`${text} ${url}`)}`} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
            <FaWhatsapp className="share__wa" /> WhatsApp
          </a>
          <a role="menuitem" href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
            <FaFacebookF className="share__fb" /> Facebook
          </a>
          <button role="menuitem" onClick={copy}>
            <HiLink /> {t("card.copyLink")}
          </button>
        </div>
      )}
    </div>
  );
}
