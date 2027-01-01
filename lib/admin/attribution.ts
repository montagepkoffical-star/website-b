export type AttributionDimension =
  | "campaign"
  | "creative"
  | "adset"
  | "placement"
  | "source"
  | "medium"
  | "landing";

export type OrderForAttribution = {
  id: string;
  order_number?: number;
  channel: string;
  status: string;
  total_minor: number;
  currency?: string;
  created_at?: string;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  utm_term?: string | null;
  utm_placement?: string | null;
  ad_campaign_id?: string | null;
  adset_id?: string | null;
  ad_id?: string | null;
  landing_path?: string | null;
  referrer_host?: string | null;
  utm_data?: unknown;
  meta_context?: unknown;
};

export type ExtractedOrderAttribution = {
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  utmPlacement: string | null;
  adCampaignId: string | null;
  adsetId: string | null;
  adId: string | null;
  landingPath: string | null;
  referrerHost: string | null;
  hasUtm: boolean;
  hasMetaClick: boolean;
  sourceBucket: "meta_utm" | "other_utm" | "meta_no_utm" | "referral" | "direct";
  sourceLabel: string;
};

export type AttributionFilterKey =
  | "campaign"
  | "source"
  | "content"
  | "placement"
  | "term"
  | "medium"
  | "landing"
  | "campaignId"
  | "adsetId"
  | "adId";

export type AttributionFilterParam = {
  key: AttributionFilterKey;
  value: string;
};

export type AttributionQueryFilter = {
  source?: string;
  campaign?: string;
  content?: string;
  placement?: string;
  term?: string;
  medium?: string;
  landing?: string;
  campaignId?: string;
  adsetId?: string;
  adId?: string;
};

export type AttributionRow = {
  key: string;
  label: string;
  secondaryLabel: string | null;
  metaId: string | null;
  filterParam: AttributionFilterParam | null;
  isTagged: boolean;
  totalOrders: number;
  confirmedOrders: number;
  fulfilledOrders: number;
  pendingOrders: number;
  cancelledOrders: number;
  onlineOrders: number;
  whatsappOrders: number;
  netSalesMinor: number;
  aovMinor: number | null;
  confirmationRatePct: number;
  cancellationRatePct: number;
  fulfillmentRatePct: number | null;
  revenueSharePct: number;
};

export type AttributionOverviewSummary = {
  totalOrders: number;
  confirmedOrders: number;
  fulfilledOrders: number;
  pendingOrders: number;
  cancelledOrders: number;
  netSalesMinor: number;
  utmTrackedOrders: number;
  utmTrackedSalesMinor: number;
  metaNoUtmOrders: number;
  directOrders: number;
  utmCoveragePct: number;
  utmSalesSharePct: number;
  overallConfirmationRatePct: number;
  overallCancellationRatePct: number;
  topCampaign: AttributionRow | null;
  topCreative: AttributionRow | null;
  topPlacement: AttributionRow | null;
  byDimension: Record<AttributionDimension, AttributionRow[]>;
};

const PLACEMENT_LABELS: Record<string, string> = {
  ig: "Instagram",
  fb: "Facebook",
  msg: "Messenger",
  an: "Audience Network",
  instagram_reels: "Instagram Reels",
  instagram_stories: "Instagram Stories",
  instagram_feed: "Instagram Feed",
  instagram_explore: "Instagram Explore",
  facebook_mobile_feed: "Facebook Mobile Feed",
  facebook_desktop_feed: "Facebook Desktop Feed",
  facebook_reels: "Facebook Reels",
  facebook_stories: "Facebook Stories",
  facebook_instream_video: "Facebook In-Stream Video",
  facebook_marketplace: "Facebook Marketplace",
};

function cleanStr(value: unknown, maxLen = 200): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

export function formatPlacementDisplay(raw?: string | null): string {
  if (!raw) return "Untagged / Direct";
  const normalized = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (PLACEMENT_LABELS[normalized]) return PLACEMENT_LABELS[normalized];
  return raw
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function isMetaReferrer(host?: string | null): boolean {
  if (!host) return false;
  const h = host.toLowerCase();
  return (
    h === "facebook.com" ||
    h.endsWith(".facebook.com") ||
    h === "instagram.com" ||
    h.endsWith(".instagram.com") ||
    h === "fb.com" ||
    h === "fb.me"
  );
}

function isMetaSource(source?: string | null): boolean {
  if (!source) return false;
  const s = source.trim().toLowerCase();
  return s === "meta" || s === "facebook" || s === "fb" || s === "instagram" || s === "ig" || s === "messenger";
}

function asObj(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function extractOrderAttribution(order: OrderForAttribution): ExtractedOrderAttribution {
  const metaCtx = asObj(order.meta_context);
  const utmDataObj = asObj(order.utm_data);
  const metaUtmObj = asObj(metaCtx?.utm);
  const touchObj =
    asObj(utmDataObj?.lastTouch) ??
    asObj(utmDataObj?.firstTouch) ??
    utmDataObj ??
    asObj(metaUtmObj?.lastTouch) ??
    asObj(metaUtmObj?.firstTouch) ??
    metaUtmObj;

  const utmSource = cleanStr(order.utm_source) ?? cleanStr(touchObj?.utmSource ?? touchObj?.utm_source);
  const utmMedium = cleanStr(order.utm_medium) ?? cleanStr(touchObj?.utmMedium ?? touchObj?.utm_medium);
  const utmCampaign = cleanStr(order.utm_campaign) ?? cleanStr(touchObj?.utmCampaign ?? touchObj?.utm_campaign);
  const utmContent = cleanStr(order.utm_content) ?? cleanStr(touchObj?.utmContent ?? touchObj?.utm_content);
  const utmTerm = cleanStr(order.utm_term) ?? cleanStr(touchObj?.utmTerm ?? touchObj?.utm_term);
  const utmPlacement =
    cleanStr(order.utm_placement) ??
    cleanStr(touchObj?.utmPlacement ?? touchObj?.utm_placement ?? touchObj?.placement);
  const adCampaignId =
    cleanStr(order.ad_campaign_id, 120) ?? cleanStr(touchObj?.adCampaignId ?? touchObj?.campaign_id, 120);
  const adsetId = cleanStr(order.adset_id, 120) ?? cleanStr(touchObj?.adsetId ?? touchObj?.adset_id, 120);
  const adId = cleanStr(order.ad_id, 120) ?? cleanStr(touchObj?.adId ?? touchObj?.ad_id, 120);
  const landingPath =
    cleanStr(order.landing_path, 300) ?? cleanStr(touchObj?.landingPath ?? touchObj?.landing_path, 300);
  const referrerHost =
    cleanStr(order.referrer_host, 150) ?? cleanStr(touchObj?.referrerHost ?? touchObj?.referrer_host, 150);

  const hasMetaClick = Boolean(cleanStr(metaCtx?.fbclid) || cleanStr(metaCtx?.fbc));
  const hasUtm = Boolean(
    utmSource ||
      utmMedium ||
      utmCampaign ||
      utmContent ||
      utmTerm ||
      utmPlacement ||
      adCampaignId ||
      adsetId ||
      adId,
  );

  let sourceBucket: ExtractedOrderAttribution["sourceBucket"] = "direct";
  let sourceLabel = "Direct / Organic";

  if (utmSource) {
    sourceBucket = isMetaSource(utmSource) ? "meta_utm" : "other_utm";
    sourceLabel = utmSource;
  } else if (hasUtm) {
    sourceBucket = hasMetaClick || isMetaReferrer(referrerHost) || adCampaignId || adId ? "meta_utm" : "other_utm";
    sourceLabel = sourceBucket === "meta_utm" ? "Meta Ads" : "Tagged Campaign";
  } else if (hasMetaClick || isMetaReferrer(referrerHost)) {
    sourceBucket = "meta_no_utm";
    sourceLabel = "Meta (no UTM)";
  } else if (referrerHost) {
    sourceBucket = "referral";
    sourceLabel = referrerHost;
  }

  return {
    utmSource,
    utmMedium,
    utmCampaign,
    utmContent,
    utmTerm,
    utmPlacement,
    adCampaignId,
    adsetId,
    adId,
    landingPath,
    referrerHost,
    hasUtm,
    hasMetaClick,
    sourceBucket,
    sourceLabel,
  };
}

type MutableBucket = {
  key: string;
  label: string;
  secondaryLabel: string | null;
  metaId: string | null;
  filterParam: AttributionFilterParam | null;
  isTagged: boolean;
  totalOrders: number;
  confirmedOrders: number;
  fulfilledOrders: number;
  pendingOrders: number;
  cancelledOrders: number;
  onlineOrders: number;
  whatsappOrders: number;
  netSalesMinor: number;
};

function dimensionDescriptor(
  dim: AttributionDimension,
  attr: ExtractedOrderAttribution,
): {
  key: string;
  label: string;
  secondaryLabel: string | null;
  metaId: string | null;
  filterParam: AttributionFilterParam | null;
  isTagged: boolean;
} {
  switch (dim) {
    case "campaign":
      if (attr.utmCampaign) {
        return {
          key: `camp:${attr.utmCampaign.toLowerCase()}`,
          label: attr.utmCampaign,
          secondaryLabel: attr.utmSource ? `Source: ${attr.utmSource}` : null,
          metaId: attr.adCampaignId ? `Campaign ID: ${attr.adCampaignId}` : null,
          filterParam: { key: "campaign", value: attr.utmCampaign },
          isTagged: true,
        };
      }
      if (attr.adCampaignId) {
        return {
          key: `campid:${attr.adCampaignId}`,
          label: `Campaign ${attr.adCampaignId}`,
          secondaryLabel: attr.utmSource ? `Source: ${attr.utmSource}` : null,
          metaId: `Campaign ID: ${attr.adCampaignId}`,
          filterParam: { key: "campaignId", value: attr.adCampaignId },
          isTagged: true,
        };
      }
      return {
        key: attr.hasMetaClick ? "__meta_no_utm__" : "__untagged__",
        label: attr.hasMetaClick ? "Meta (no UTM)" : "Untagged / Direct",
        secondaryLabel: attr.hasMetaClick ? "Clicked Meta ad without utm_campaign" : null,
        metaId: null,
        filterParam: attr.hasMetaClick
          ? { key: "source", value: "__meta_no_utm__" }
          : { key: "source", value: "__direct__" },
        isTagged: false,
      };

    case "creative":
      if (attr.utmContent) {
        return {
          key: `ad:${attr.utmContent.toLowerCase()}`,
          label: attr.utmContent,
          secondaryLabel: attr.utmCampaign ? `Campaign: ${attr.utmCampaign}` : null,
          metaId: attr.adId ? `Ad ID: ${attr.adId}` : null,
          filterParam: { key: "content", value: attr.utmContent },
          isTagged: true,
        };
      }
      if (attr.adId) {
        return {
          key: `adid:${attr.adId}`,
          label: `Ad ${attr.adId}`,
          secondaryLabel: attr.utmCampaign ? `Campaign: ${attr.utmCampaign}` : null,
          metaId: `Ad ID: ${attr.adId}`,
          filterParam: { key: "adId", value: attr.adId },
          isTagged: true,
        };
      }
      return {
        key: attr.hasMetaClick ? "__meta_no_utm__" : "__untagged__",
        label: attr.hasMetaClick ? "Meta (no utm_content)" : "Untagged / Direct",
        secondaryLabel: null,
        metaId: null,
        filterParam: attr.hasMetaClick ? { key: "source", value: "__meta_no_utm__" } : null,
        isTagged: false,
      };

    case "adset":
      if (attr.utmTerm) {
        return {
          key: `adset:${attr.utmTerm.toLowerCase()}`,
          label: attr.utmTerm,
          secondaryLabel: attr.utmCampaign ? `Campaign: ${attr.utmCampaign}` : null,
          metaId: attr.adsetId ? `Ad Set ID: ${attr.adsetId}` : null,
          filterParam: { key: "term", value: attr.utmTerm },
          isTagged: true,
        };
      }
      if (attr.adsetId) {
        return {
          key: `adsetid:${attr.adsetId}`,
          label: `Ad Set ${attr.adsetId}`,
          secondaryLabel: attr.utmCampaign ? `Campaign: ${attr.utmCampaign}` : null,
          metaId: `Ad Set ID: ${attr.adsetId}`,
          filterParam: { key: "adsetId", value: attr.adsetId },
          isTagged: true,
        };
      }
      return {
        key: "__untagged__",
        label: attr.hasMetaClick ? "Meta (no utm_term)" : "Untagged / Direct",
        secondaryLabel: null,
        metaId: null,
        filterParam: null,
        isTagged: false,
      };

    case "placement":
      if (attr.utmPlacement) {
        return {
          key: `plac:${attr.utmPlacement.toLowerCase()}`,
          label: formatPlacementDisplay(attr.utmPlacement),
          secondaryLabel: attr.utmSource ? `Source: ${attr.utmSource}` : null,
          metaId: attr.utmPlacement !== formatPlacementDisplay(attr.utmPlacement) ? attr.utmPlacement : null,
          filterParam: { key: "placement", value: attr.utmPlacement },
          isTagged: true,
        };
      }
      return {
        key: "__untagged__",
        label: attr.hasMetaClick ? "Meta (no placement tag)" : "Untagged / Direct",
        secondaryLabel: null,
        metaId: null,
        filterParam: null,
        isTagged: false,
      };

    case "source":
      return {
        key: `src:${attr.sourceBucket}:${attr.sourceLabel.toLowerCase()}`,
        label: attr.sourceLabel,
        secondaryLabel: attr.utmMedium ? `Medium: ${attr.utmMedium}` : attr.referrerHost ? `Ref: ${attr.referrerHost}` : null,
        metaId: null,
        filterParam:
          attr.utmSource
            ? { key: "source", value: attr.utmSource }
            : attr.sourceBucket === "meta_no_utm"
              ? { key: "source", value: "__meta_no_utm__" }
              : attr.sourceBucket === "direct"
                ? { key: "source", value: "__direct__" }
                : attr.sourceBucket === "meta_utm"
                  ? { key: "source", value: "__meta_utm__" }
                  : null,
        isTagged: attr.sourceBucket === "meta_utm" || attr.sourceBucket === "other_utm",
      };

    case "medium":
      if (attr.utmMedium) {
        return {
          key: `med:${attr.utmMedium.toLowerCase()}`,
          label: attr.utmMedium,
          secondaryLabel: attr.utmSource ? `Source: ${attr.utmSource}` : null,
          metaId: null,
          filterParam: { key: "medium", value: attr.utmMedium },
          isTagged: true,
        };
      }
      return {
        key: "__untagged__",
        label: attr.hasMetaClick ? "Meta (no utm_medium)" : "Untagged / Direct",
        secondaryLabel: null,
        metaId: null,
        filterParam: null,
        isTagged: false,
      };

    case "landing":
      if (attr.landingPath) {
        return {
          key: `land:${attr.landingPath}`,
          label: attr.landingPath,
          secondaryLabel: attr.utmCampaign ? `Top campaign: ${attr.utmCampaign}` : null,
          metaId: null,
          filterParam: { key: "landing", value: attr.landingPath },
          isTagged: Boolean(attr.landingPath && attr.hasUtm),
        };
      }
      return {
        key: "__unknown_landing__",
        label: "Unknown / Direct Checkout",
        secondaryLabel: null,
        metaId: null,
        filterParam: null,
        isTagged: false,
      };
  }
}

function finalizeRows(buckets: Map<string, MutableBucket>, totalNetSalesMinor: number): AttributionRow[] {
  return [...buckets.values()]
    .map((b) => {
      const aovMinor = b.confirmedOrders > 0 ? Math.round(b.netSalesMinor / b.confirmedOrders) : null;
      const confirmationRatePct =
        b.totalOrders > 0 ? Math.round((b.confirmedOrders / b.totalOrders) * 1000) / 10 : 0;
      const cancellationRatePct =
        b.totalOrders > 0 ? Math.round((b.cancelledOrders / b.totalOrders) * 1000) / 10 : 0;
      const fulfillmentRatePct =
        b.confirmedOrders > 0 ? Math.round((b.fulfilledOrders / b.confirmedOrders) * 1000) / 10 : null;
      const revenueSharePct =
        totalNetSalesMinor > 0 ? Math.round((b.netSalesMinor / totalNetSalesMinor) * 1000) / 10 : 0;

      return {
        ...b,
        aovMinor,
        confirmationRatePct,
        cancellationRatePct,
        fulfillmentRatePct,
        revenueSharePct,
      };
    })
    .sort(
      (a, b) =>
        Number(b.isTagged) - Number(a.isTagged) ||
        b.netSalesMinor - a.netSalesMinor ||
        b.totalOrders - a.totalOrders ||
        a.label.localeCompare(b.label),
    );
}

export function aggregateAttribution(orders: OrderForAttribution[]): AttributionOverviewSummary {
  const dimensions: AttributionDimension[] = [
    "campaign",
    "creative",
    "adset",
    "placement",
    "source",
    "medium",
    "landing",
  ];
  const maps: Record<AttributionDimension, Map<string, MutableBucket>> = {
    campaign: new Map(),
    creative: new Map(),
    adset: new Map(),
    placement: new Map(),
    source: new Map(),
    medium: new Map(),
    landing: new Map(),
  };

  let totalOrders = 0;
  let confirmedOrders = 0;
  let fulfilledOrders = 0;
  let pendingOrders = 0;
  let cancelledOrders = 0;
  let netSalesMinor = 0;
  let utmTrackedOrders = 0;
  let utmTrackedSalesMinor = 0;
  let metaNoUtmOrders = 0;
  let directOrders = 0;

  for (const order of orders) {
    const attr = extractOrderAttribution(order);
    const isConfirmedOrFulfilled = order.status === "confirmed" || order.status === "fulfilled";
    const isFulfilled = order.status === "fulfilled";
    const isPending = order.status === "pending";
    const isCancelled = order.status === "cancelled";

    totalOrders += 1;
    if (isConfirmedOrFulfilled) {
      confirmedOrders += 1;
      netSalesMinor += order.total_minor;
    }
    if (isFulfilled) fulfilledOrders += 1;
    if (isPending) pendingOrders += 1;
    if (isCancelled) cancelledOrders += 1;

    if (attr.hasUtm) {
      utmTrackedOrders += 1;
      if (isConfirmedOrFulfilled) utmTrackedSalesMinor += order.total_minor;
    } else if (attr.sourceBucket === "meta_no_utm") {
      metaNoUtmOrders += 1;
    } else if (attr.sourceBucket === "direct") {
      directOrders += 1;
    }

    for (const dim of dimensions) {
      const desc = dimensionDescriptor(dim, attr);
      let bucket = maps[dim].get(desc.key);
      if (!bucket) {
        bucket = {
          key: desc.key,
          label: desc.label,
          secondaryLabel: desc.secondaryLabel,
          metaId: desc.metaId,
          filterParam: desc.filterParam,
          isTagged: desc.isTagged,
          totalOrders: 0,
          confirmedOrders: 0,
          fulfilledOrders: 0,
          pendingOrders: 0,
          cancelledOrders: 0,
          onlineOrders: 0,
          whatsappOrders: 0,
          netSalesMinor: 0,
        };
        maps[dim].set(desc.key, bucket);
      } else {
        if (!bucket.metaId && desc.metaId) bucket.metaId = desc.metaId;
        if (!bucket.secondaryLabel && desc.secondaryLabel) bucket.secondaryLabel = desc.secondaryLabel;
      }

      bucket.totalOrders += 1;
      if (isConfirmedOrFulfilled) {
        bucket.confirmedOrders += 1;
        bucket.netSalesMinor += order.total_minor;
      }
      if (isFulfilled) bucket.fulfilledOrders += 1;
      if (isPending) bucket.pendingOrders += 1;
      if (isCancelled) bucket.cancelledOrders += 1;
      if (order.channel === "whatsapp") bucket.whatsappOrders += 1;
      else bucket.onlineOrders += 1;
    }
  }

  const byDimension: Record<AttributionDimension, AttributionRow[]> = {
    campaign: finalizeRows(maps.campaign, netSalesMinor),
    creative: finalizeRows(maps.creative, netSalesMinor),
    adset: finalizeRows(maps.adset, netSalesMinor),
    placement: finalizeRows(maps.placement, netSalesMinor),
    source: finalizeRows(maps.source, netSalesMinor),
    medium: finalizeRows(maps.medium, netSalesMinor),
    landing: finalizeRows(maps.landing, netSalesMinor),
  };

  return {
    totalOrders,
    confirmedOrders,
    fulfilledOrders,
    pendingOrders,
    cancelledOrders,
    netSalesMinor,
    utmTrackedOrders,
    utmTrackedSalesMinor,
    metaNoUtmOrders,
    directOrders,
    utmCoveragePct: totalOrders > 0 ? Math.round((utmTrackedOrders / totalOrders) * 1000) / 10 : 0,
    utmSalesSharePct:
      netSalesMinor > 0 ? Math.round((utmTrackedSalesMinor / netSalesMinor) * 1000) / 10 : 0,
    overallConfirmationRatePct:
      totalOrders > 0 ? Math.round((confirmedOrders / totalOrders) * 1000) / 10 : 0,
    overallCancellationRatePct:
      totalOrders > 0 ? Math.round((cancelledOrders / totalOrders) * 1000) / 10 : 0,
    topCampaign: byDimension.campaign.find((r) => r.isTagged) ?? null,
    topCreative: byDimension.creative.find((r) => r.isTagged) ?? null,
    topPlacement: byDimension.placement.find((r) => r.isTagged) ?? null,
    byDimension,
  };
}

export function matchesAttributionFilter(
  order: OrderForAttribution,
  filter: AttributionQueryFilter,
): boolean {
  const attr = extractOrderAttribution(order);
  if (filter.campaign && attr.utmCampaign !== filter.campaign) return false;
  if (filter.content && attr.utmContent !== filter.content) return false;
  if (filter.placement && attr.utmPlacement !== filter.placement) return false;
  if (filter.term && attr.utmTerm !== filter.term) return false;
  if (filter.medium && attr.utmMedium !== filter.medium) return false;
  if (filter.landing && attr.landingPath !== filter.landing) return false;
  if (filter.campaignId && attr.adCampaignId !== filter.campaignId) return false;
  if (filter.adsetId && attr.adsetId !== filter.adsetId) return false;
  if (filter.adId && attr.adId !== filter.adId) return false;
  if (filter.source) {
    if (filter.source === "__meta_no_utm__") {
      if (attr.sourceBucket !== "meta_no_utm") return false;
    } else if (filter.source === "__direct__") {
      if (attr.sourceBucket !== "direct") return false;
    } else if (filter.source === "__meta_utm__") {
      if (attr.sourceBucket !== "meta_utm") return false;
    } else if (attr.utmSource !== filter.source) {
      return false;
    }
  }
  return true;
}
