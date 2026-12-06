import React from "react";
import { Link } from "react-router-dom";
import { HiBadgeCheck, HiLocationMarker } from "react-icons/hi";
import ProgressBar from "./ProgressBar";
import { SaveButton } from "./CampaignActions";
import { useUi } from "../context/UiContext";
import { CARD_SIZES, campaignImage, campaignSrcSet, daysLeft, formatNumber, formatTaka, isEnded, percentFunded } from "../utils/format";

/** `priority` cards are at the top of the page: their image loads right away. */
export default function CampaignCard({ campaign, priority = false }) {
  const { t } = useUi();
  const pct = percentFunded(campaign);
  const ended = isEnded(campaign);
  const days = daysLeft(campaign);
  const endingSoon = !ended && pct < 100 && days <= 7;
  const isNew = !ended && Date.now() - campaign.createdAt < 3 * 24 * 60 * 60 * 1000;

  return (
    <div className="campaign-card-wrap">
      <Link to={`/campaigns/${campaign.id}`} className="card campaign-card">
        <div className="campaign-card__media">
          <img
            src={campaignImage(campaign)}
            srcSet={campaignSrcSet(campaign)}
            sizes={CARD_SIZES}
            alt=""
            loading={priority ? "eager" : "lazy"}
            fetchpriority={priority ? "high" : undefined}
            decoding="async"
            width="600"
            height="375"
          />
          <span className="chip chip--overlay">{t(`category.${campaign.category}`)}</span>
          {pct >= 100 ? (
            <span className="badge-funded">{t("card.badgeFunded")}</span>
          ) : endingSoon ? (
            <span className="badge-funded badge-urgent">{t("card.endingSoon")}</span>
          ) : isNew ? (
            <span className="badge-funded badge-new">{t("card.new")}</span>
          ) : null}
        </div>
        <div className="campaign-card__body">
          <h3 className="campaign-card__title">
            {campaign.title}
            {campaign.verified && (
              <HiBadgeCheck className="verified-icon" aria-label={t("card.verified")} title={t("card.verified")} />
            )}
          </h3>
          <p className="campaign-card__summary">{campaign.summary}</p>
          <p className="muted small campaign-card__loc">
            <HiLocationMarker /> {campaign.location}
          </p>
          <ProgressBar value={pct} />
          <div className="campaign-card__stats">
            <div>
              <strong>{formatTaka(campaign.raised)}</strong>
              <span>{t("card.funded", { pct: formatNumber(pct) })}</span>
            </div>
            <div className="text-right">
              <strong>{ended ? t("card.ended") : formatNumber(days)}</strong>
              <span>{ended ? "" : days === 1 ? t("card.dayLeft") : t("card.daysLeft")}</span>
            </div>
          </div>
        </div>
      </Link>
      <SaveButton campaignId={campaign.id} />
    </div>
  );
}
