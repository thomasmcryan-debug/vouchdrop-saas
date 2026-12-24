import { isPaidPlan } from '../data/plans.js';

export function hasVerifiedCustomDomain(workspace) {
  return Boolean(
    workspace &&
      isPaidPlan(workspace.plan) &&
      workspace.customDomain &&
      workspace.customDomainVerified === true
  );
}

export function buildClubOrigin(config, workspace) {
  if (hasVerifiedCustomDomain(workspace)) {
    return `https://${workspace.customDomain}`;
  }
  return config.appUrl;
}

export function buildPortalUrl(config, workspace, magicToken) {
  const origin = buildClubOrigin(config, workspace);
  return `${origin}/#portal/${magicToken}`;
}

export function buildOfferUrl(config, workspace, offerToken) {
  const origin = buildClubOrigin(config, workspace);
  return `${origin}/#offer/${offerToken}`;
}

export function buildJoinUrl(config, workspace) {
  if (hasVerifiedCustomDomain(workspace)) {
    return `https://${workspace.customDomain}`;
  }
  return `${config.appUrl}/${workspace.slug}`;
}

export function buildProofEmbedScriptUrl(config, workspace) {
  const origin = buildClubOrigin(config, workspace);
  return `${origin}/proof-embed.js`;
}
