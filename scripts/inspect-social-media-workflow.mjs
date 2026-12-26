import { validateManifest } from "./collect-production-evidence.mjs";
import { inspectDestination, inspectInventory } from "../functions/_lib/social-media-production-assessment.js";
import { planEvents } from "../functions/_lib/social-media-events.js";

// The supplied current/previous records are the prepared baseline inventories.
// Collection evidence is diagnostic, never an authenticated activation input.
export async function inspectWorkflow({ manifest, collection, record, language, records, expectedIds, previous=[], current=[], baselineEstablished=false } = {}) {
  validateManifest(manifest);
  if (!record || collection?.policyVersion !== "SMD-05C-COLLECTION-V1.0") throw new Error("Missing workflow evidence");
  if (collection.manifestSha256 !== manifest.manifestSha256) throw new Error("Collection manifest mismatch");
  if (!Array.isArray(records) || records.filter(r=>r.sourceSystem===record.sourceSystem&&r.sourceId===record.sourceId).length!==1) throw new Error("Source not uniquely present");
  const source = records.find(r=>r.sourceSystem===record.sourceSystem&&r.sourceId===record.sourceId);
  const url = source.sourceSystem==="LFA" ? "https://onocra.com"+source.sourcePath : null;
  const page = manifest.pages.find(p=>p.route===source.sourcePath);
  const observation = collection.page ?? {};
  const bound = Boolean(page && url && observation.url===url && observation.finalUrl===url && observation.buildContentSha256===page.contentSha256);
  // Collector does not independently establish native language/indexability.
  const destination = inspectDestination(source,language,{
    ...observation, buildContentSha256:bound?page.contentSha256:null,
    deliveredContentSha256:bound?observation.deliveredContentSha256:null,
    canonicals:[],nativeLanguage:false,indexable:false,
  });
  const inventory = await inspectInventory(source.sourceSystem,records,expectedIds);
  const eventPlan = await planEvents({sourceSystem:source.sourceSystem,previous,current,baselineEstablished,complete:false});
  const reasons = ["PROVIDER_AUTHENTICATION_REVIEW_REQUIRED","NATIVE_LANGUAGE_AND_CANONICAL_EVIDENCE_REQUIRED","VERIFIED_INVENTORY_COMPLETENESS_REQUIRED","ACCEPTED_BASELINE_REQUIRED"];
  if (!bound) reasons.push("PUBLIC_PAGE_BINDING_UNCONFIRMED");
  if (collection.provider?.commitSha!==manifest.commitSha) reasons.push("DEPLOYMENT_COMMIT_MISMATCH");
  if (!inventory.suppliedInventoryMatches) reasons.push("INVENTORY_MISMATCH");
  return {policyVersion:"SMD-05DEF-WORKFLOW-V1.0",pageEvidenceBound:bound,destination,inventory,eventPlan,reasons,verificationStatus:"held",productionVerified:false,inventoryCompletenessVerified:false,baselineAcceptanceAllowed:false,publicationEventAllowed:false,distributionAllowed:false,databaseWritesAllowed:false};
}
