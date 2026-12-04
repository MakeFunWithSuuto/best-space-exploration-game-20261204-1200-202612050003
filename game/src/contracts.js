// Signal triangulation contracts: orbital discoveries reveal hidden deep-space vaults
// and emit bearing vectors that actively reshape the player's next route decision.

export const TRIANGULATION_LINKS = [
  { triggerSiteId: 'cryo_nereid', targetSiteId: 'meridian_ark', bonusCredits: 420, clueTitle: 'Meridian-II Distress Bearing', clueDetail: 'Sector III ark pinned (+420 CR)' },
  { triggerSiteId: 'orrery_isle', targetSiteId: 'cinder_vault', bonusCredits: 550, clueTitle: 'Astrolabe Vault IV Triangulated', clueDetail: 'Sector IV cache revealed (+550 CR)' },
  { triggerSiteId: 'meridian_glass', targetSiteId: 'sovereign_vault', bonusCredits: 720, clueTitle: 'Sovereign Choir Vault Unlocked', clueDetail: 'Sector V archive pinned (+720 CR)' },
];

export function evaluateTriangulation(world, scannedSite) {
  let unlockedLead = null, completedLead = null;
  for (const lead of world.activeLeads) {
    if (!lead.completed && lead.targetSiteId === scannedSite.id) {
      lead.completed = true; world.credits += lead.bonusCredits; world.score += lead.bonusCredits;
      world.unlockedMedals.add('vault_finder'); completedLead = lead;
      world.pushLog({ tag: 'VAULT', title: `Triangulated: ${scannedSite.name}`, site: scannedSite.name, credits: lead.bonusCredits, detail: `Chain contract fulfilled · +${lead.bonusCredits} CR`, accent: '#ffd584' });
    }
  }
  for (const link of TRIANGULATION_LINKS) {
    if (link.triggerSiteId !== scannedSite.id || world.activeLeads.some((l) => l.targetSiteId === link.targetSiteId)) continue;
    const target = world.galaxy.sites.find((s) => s.id === link.targetSiteId);
    if (!target) continue;
    target.hidden = false; target.discovered = true;
    const lead = { ...link, sourceSiteId: scannedSite.id, targetName: target.name, completed: false };
    world.activeLeads.push(lead); world.waypointId = target.id; unlockedLead = lead;
    world.pushLog({ tag: 'LEAD', title: link.clueTitle, site: target.name, credits: 0, detail: link.clueDetail, accent: '#b392ff' });
  }
  return { unlockedLead, completedLead };
}

export function revealAllHiddenVaults(world) {
  let n = 0;
  for (const s of world.galaxy.sites) if (s.hidden) { s.hidden = false; s.discovered = true; n += 1; }
  return n;
}
