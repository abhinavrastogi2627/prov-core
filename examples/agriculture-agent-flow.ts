/**
 * Extended Agriculture Use Case — Agent MCP Flow
 *
 * Full supply chain: pesticide manufacturing → distribution → farm →
 * autonomous robot (ML weed detection + targeted spraying) → harvest → buyer
 *
 * This simulates exactly what an AI agent would do via MCP tool calls.
 *
 * Run: npx tsx examples/agriculture-agent-flow.ts
 */

import { construct } from '../packages/mcp/src/tools/construct.js'
import { validateDocument } from '../packages/mcp/src/tools/validate.js'
import { traceLineage } from '../packages/mcp/src/tools/lineage.js'
import { serializeDocument } from '../packages/mcp/src/tools/serialize.js'
import { store } from '../packages/mcp-local-fs/src/tools/store.js'
import { retrieve } from '../packages/mcp-local-fs/src/tools/retrieve.js'
import { list } from '../packages/mcp-local-fs/src/tools/list.js'
import { mkdtemp } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

async function main() {
  const storeDir = await mkdtemp(join(tmpdir(), 'farm-prov-'))

  console.log('═══════════════════════════════════════════════════')
  console.log(' AGENT FLOW: Autonomous Robot Pesticide Spraying')
  console.log(' Full supply chain with ML weed detection')
  console.log('═══════════════════════════════════════════════════')

  // ============================================================
  // STEP 1: Agent calls prov_construct
  //
  // User said: "Robot-07 just finished spraying field B3 with
  // glyphosate. It used its ML model to detect weeds first and
  // only sprayed where needed. Jan authorized it. Record the
  // full provenance including the pesticide supply chain."
  // ============================================================

  console.log('\n▶ Step 1: prov_construct')
  console.log('  Agent builds the full provenance graph...\n')

  const constructed = construct({
    namespaces: {
      farm: 'http://example-farm.eu/ns/',
      sc: 'http://example-farm.eu/supply-chain/',
      ml: 'http://example-farm.eu/ml/',
      prov: 'http://www.w3.org/ns/prov#',
    },

    entities: [
      // === SUPPLY CHAIN: Pesticide manufacturing → distribution ===
      {
        id: 'sc:raw-glyphosate',
        'prov:type': 'sc:RawMaterial',
        'sc:substance': 'Glyphosate technical grade',
        'sc:purity': '95%',
        'sc:origin': 'Chemical plant, Frankfurt, DE',
      },
      {
        id: 'sc:formulation-360',
        'prov:type': 'sc:FormulatedProduct',
        'sc:productName': 'AgriClean 360 SL',
        'sc:activeIngredient': 'Glyphosate 360 g/L',
        'sc:registrationNumber': 'EU/2024/1234',
      },
      {
        id: 'sc:batch-GLY-2026-04',
        'prov:type': 'sc:ProductBatch',
        'sc:batchNumber': 'GLY-2026-04-1182',
        'sc:productionDate': '2026-04-10',
        'sc:expiryDate': '2027-04-10',
        'sc:volume_L': 5000,
        'sc:qcPassed': true,
      },
      {
        id: 'sc:delivery-to-farm',
        'prov:type': 'sc:DeliveredShipment',
        'sc:deliveryDate': '2026-04-25',
        'sc:quantity_L': 50,
        'sc:invoiceNumber': 'INV-2026-4821',
      },

      // === ML: Weed detection model ===
      {
        id: 'ml:weed-training-data',
        'prov:type': 'ml:TrainingDataset',
        'ml:images': 12000,
        'ml:classes': ['wheat', 'broadleaf_weed', 'grass_weed', 'soil'],
        'ml:source': 'EuroCrops-Weed-2025 dataset',
        'ml:license': 'CC-BY-4.0',
      },
      {
        id: 'ml:weed-model-v3',
        'prov:type': 'ml:VisionModel',
        'ml:architecture': 'YOLOv9-tiny',
        'ml:mAP': 0.92,
        'ml:inferenceTime_ms': 8,
        'ml:deployedOn': 'NVIDIA Jetson Orin Nano',
      },
      {
        id: 'ml:weed-map-B3-20260526',
        'prov:type': 'ml:WeedMap',
        'ml:detectedWeeds': 847,
        'ml:fieldCoverage_pct': 100,
        'ml:weedDensity_per_m2': 3.4,
        'ml:sprayReduction_pct': 62,  // only 38% of field needs spraying!
      },

      // === FARM: Field, spraying, harvest ===
      {
        id: 'farm:field-B3',
        'prov:type': 'farm:AgriculturalParcel',
        'farm:parcelId': 'B3',
        'farm:crop': 'wheat',
        'farm:area_ha': 2.5,
        'farm:location': 'POINT(14.505 46.051)',
      },
      {
        id: 'farm:field-B3-treated',
        'prov:type': 'farm:TreatedParcel',
        'farm:treatmentDate': '2026-05-26',
        'farm:dosage_L_per_ha': 1.14,  // reduced from 3.0 thanks to ML!
        'farm:totalVolume_L': 2.85,    // 62% less pesticide
        'farm:withholdingPeriod_days': 14,
        'farm:earliestHarvest': '2026-06-09',
      },
      {
        id: 'farm:spray-log',
        'prov:type': 'farm:SprayLog',
        'farm:format': 'ISO 11783',
        'farm:gpsTrackPoints': 1247,
        'farm:coveragePercent': 98.7,
        'farm:targetedSpray': true,
      },
      {
        id: 'farm:sensor-data',
        'prov:type': 'farm:SensorData',
        'farm:windSpeed_avg_ms': 2.3,
        'farm:temperature_C': 18.5,
        'farm:humidity_pct': 65,
      },
      {
        id: 'farm:harvest-B3-2026',
        'prov:type': 'farm:HarvestedCrop',
        'farm:crop': 'wheat',
        'farm:harvestDate': '2026-08-15',
        'farm:yield_t_per_ha': 6.2,
        'farm:residueTest': 'PASS',
        'farm:residueLevel_mg_per_kg': 0.008,  // even lower with targeted spraying
      },
      {
        id: 'farm:buyer-delivery',
        'prov:type': 'sc:DeliveredGrain',
        'sc:buyer': 'GrainMill Corp',
        'sc:deliveryDate': '2026-08-20',
        'sc:quantity_t': 15.5,
        'sc:qualityGrade': 'A',
        'sc:certifications': ['GlobalG.A.P.', 'EU organic transition'],
      },
    ],

    activities: [
      // Supply chain activities
      {
        id: 'sc:formulation',
        'prov:type': 'sc:Manufacturing',
        startTime: '2026-04-08T00:00:00Z',
        endTime: '2026-04-10T00:00:00Z',
      },
      {
        id: 'sc:quality-check',
        'prov:type': 'sc:QualityControl',
        startTime: '2026-04-10T00:00:00Z',
        endTime: '2026-04-11T00:00:00Z',
      },
      {
        id: 'sc:distribution',
        'prov:type': 'sc:Transport',
        startTime: '2026-04-20T00:00:00Z',
        endTime: '2026-04-25T00:00:00Z',
        'sc:route': 'Frankfurt → Ljubljana → Celje',
      },
      // ML activities
      {
        id: 'ml:training-run',
        'prov:type': 'ml:TrainingRun',
        startTime: '2026-03-01T00:00:00Z',
        endTime: '2026-03-05T00:00:00Z',
        'ml:framework': 'PyTorch',
        'ml:epochs': 100,
        'ml:gpu': 'RTX 4090',
      },
      {
        id: 'ml:weed-scan',
        'prov:type': 'ml:InferenceRun',
        startTime: '2026-05-26T07:30:00Z',
        endTime: '2026-05-26T07:55:00Z',
        'ml:imagesProcessed': 2500,
      },
      // Farm activities
      {
        id: 'farm:spray-mission',
        'prov:type': 'farm:SprayMission',
        startTime: '2026-05-26T08:00:00Z',
        endTime: '2026-05-26T09:30:00Z',
        'farm:method': 'targeted-autonomous',
        'farm:nozzleType': 'AI110-03',
      },
      {
        id: 'farm:harvest',
        'prov:type': 'farm:HarvestActivity',
        startTime: '2026-08-15T06:00:00Z',
        endTime: '2026-08-15T14:00:00Z',
      },
      {
        id: 'farm:grain-delivery',
        'prov:type': 'sc:Handoff',
        startTime: '2026-08-20T08:00:00Z',
        endTime: '2026-08-20T10:00:00Z',
      },
    ],

    agents: [
      { id: 'sc:acmechem', 'prov:type': 'prov:Organization', 'sc:name': 'AcmeChem GmbH', 'sc:country': 'DE' },
      { id: 'sc:distributor', 'prov:type': 'prov:Organization', 'sc:name': 'AgroDistri d.o.o.', 'sc:country': 'SI' },
      { id: 'sc:qc-inspector', 'prov:type': 'prov:Person', 'sc:name': 'Max Mueller', 'sc:role': 'QC Manager' },
      { id: 'ml:ml-team', 'prov:type': 'prov:Organization', 'ml:name': 'AgTech AI Lab' },
      { id: 'farm:robot-07', 'prov:type': 'prov:SoftwareAgent', 'farm:model': 'AgBot Sprayer X3', 'farm:serialNumber': 'ABX3-2024-0712' },
      { id: 'farm:operator-ana', 'prov:type': 'prov:Person', 'farm:name': 'Ana Primer', 'farm:license': 'SI-PPP-2024-0891' },
      { id: 'farm:soncna-polja', 'prov:type': 'prov:Organization', 'farm:name': 'Soncna Polja d.o.o.' },
      { id: 'sc:grainmill', 'prov:type': 'prov:Organization', 'sc:name': 'GrainMill Corp', 'sc:role': 'Grain buyer' },
    ],

    relations: [
      // === SUPPLY CHAIN ===
      // Manufacturing
      { type: 'wasGeneratedBy', entity: 'sc:formulation-360', activity: 'sc:formulation' },
      { type: 'used', activity: 'sc:formulation', entity: 'sc:raw-glyphosate' },
      { type: 'wasDerivedFrom', generatedEntity: 'sc:formulation-360', usedEntity: 'sc:raw-glyphosate' },
      { type: 'wasAssociatedWith', activity: 'sc:formulation', agent: 'sc:acmechem' },
      // Quality control
      { type: 'wasGeneratedBy', entity: 'sc:batch-GLY-2026-04', activity: 'sc:quality-check' },
      { type: 'used', activity: 'sc:quality-check', entity: 'sc:formulation-360' },
      { type: 'wasDerivedFrom', generatedEntity: 'sc:batch-GLY-2026-04', usedEntity: 'sc:formulation-360' },
      { type: 'wasAssociatedWith', activity: 'sc:quality-check', agent: 'sc:qc-inspector' },
      // Distribution
      { type: 'wasGeneratedBy', entity: 'sc:delivery-to-farm', activity: 'sc:distribution' },
      { type: 'used', activity: 'sc:distribution', entity: 'sc:batch-GLY-2026-04' },
      { type: 'wasDerivedFrom', generatedEntity: 'sc:delivery-to-farm', usedEntity: 'sc:batch-GLY-2026-04' },
      { type: 'wasAssociatedWith', activity: 'sc:distribution', agent: 'sc:distributor' },
      { type: 'wasAttributedTo', entity: 'sc:batch-GLY-2026-04', agent: 'sc:acmechem' },

      // === ML PIPELINE ===
      { type: 'wasGeneratedBy', entity: 'ml:weed-model-v3', activity: 'ml:training-run' },
      { type: 'used', activity: 'ml:training-run', entity: 'ml:weed-training-data' },
      { type: 'wasDerivedFrom', generatedEntity: 'ml:weed-model-v3', usedEntity: 'ml:weed-training-data' },
      { type: 'wasAssociatedWith', activity: 'ml:training-run', agent: 'ml:ml-team' },
      // Weed scan on the field
      { type: 'wasGeneratedBy', entity: 'ml:weed-map-B3-20260526', activity: 'ml:weed-scan' },
      { type: 'used', activity: 'ml:weed-scan', entity: 'farm:field-B3' },
      { type: 'used', activity: 'ml:weed-scan', entity: 'ml:weed-model-v3' },
      { type: 'wasAssociatedWith', activity: 'ml:weed-scan', agent: 'farm:robot-07' },
      { type: 'wasDerivedFrom', generatedEntity: 'ml:weed-map-B3-20260526', usedEntity: 'ml:weed-model-v3' },
      { type: 'wasDerivedFrom', generatedEntity: 'ml:weed-map-B3-20260526', usedEntity: 'farm:field-B3' },

      // === SPRAY MISSION ===
      { type: 'used', activity: 'farm:spray-mission', entity: 'farm:field-B3' },
      { type: 'used', activity: 'farm:spray-mission', entity: 'sc:delivery-to-farm' },
      { type: 'used', activity: 'farm:spray-mission', entity: 'ml:weed-map-B3-20260526' },  // robot used the weed map!
      { type: 'wasGeneratedBy', entity: 'farm:field-B3-treated', activity: 'farm:spray-mission' },
      { type: 'wasGeneratedBy', entity: 'farm:spray-log', activity: 'farm:spray-mission' },
      { type: 'wasGeneratedBy', entity: 'farm:sensor-data', activity: 'farm:spray-mission' },
      { type: 'wasDerivedFrom', generatedEntity: 'farm:field-B3-treated', usedEntity: 'farm:field-B3' },
      { type: 'wasDerivedFrom', generatedEntity: 'farm:field-B3-treated', usedEntity: 'sc:delivery-to-farm' },
      { type: 'wasAssociatedWith', activity: 'farm:spray-mission', agent: 'farm:robot-07' },
      { type: 'wasAssociatedWith', activity: 'farm:spray-mission', agent: 'farm:operator-ana' },

      // === HARVEST ===
      { type: 'wasGeneratedBy', entity: 'farm:harvest-B3-2026', activity: 'farm:harvest' },
      { type: 'used', activity: 'farm:harvest', entity: 'farm:field-B3-treated' },
      { type: 'wasDerivedFrom', generatedEntity: 'farm:harvest-B3-2026', usedEntity: 'farm:field-B3-treated' },

      // === DELIVERY TO BUYER ===
      { type: 'wasGeneratedBy', entity: 'farm:buyer-delivery', activity: 'farm:grain-delivery' },
      { type: 'used', activity: 'farm:grain-delivery', entity: 'farm:harvest-B3-2026' },
      { type: 'wasDerivedFrom', generatedEntity: 'farm:buyer-delivery', usedEntity: 'farm:harvest-B3-2026' },
      { type: 'wasAssociatedWith', activity: 'farm:grain-delivery', agent: 'farm:soncna-polja' },
      { type: 'wasAssociatedWith', activity: 'farm:grain-delivery', agent: 'sc:grainmill' },

      // === DELEGATION ===
      { type: 'actedOnBehalfOf', delegate: 'farm:robot-07', responsible: 'farm:operator-ana' },
      { type: 'actedOnBehalfOf', delegate: 'farm:operator-ana', responsible: 'farm:soncna-polja' },
      { type: 'actedOnBehalfOf', delegate: 'sc:qc-inspector', responsible: 'sc:acmechem' },
    ],

    validate: true,
  })

  console.log(`  Stats: ${JSON.stringify(constructed.stats)}`)
  console.log(`  Valid: ${constructed.valid}`)
  if (!constructed.valid) {
    console.log('  VIOLATIONS:', constructed.violations)
    return
  }

  // ============================================================
  // STEP 2: Agent calls prov_validate (explicit check)
  // ============================================================

  console.log('\n▶ Step 2: prov_validate')
  const validation = validateDocument({ document: constructed.document })
  console.log(`  Valid: ${validation.valid}`)
  console.log(`  Elements checked: ${JSON.stringify(validation.stats)}`)

  // ============================================================
  // STEP 3: Agent calls prov_store (persist to local FS)
  // ============================================================

  console.log('\n▶ Step 3: prov_store')
  const stored = await store(storeDir, {
    record: constructed.document,
    id: 'farm-B3-spray-20260526',
  })
  console.log(`  Stored at: ${stored.reference}`)
  console.log(`  ID: ${stored.id}`)

  // ============================================================
  // STEP 4: Agent calls prov_lineage — multiple queries
  // ============================================================

  console.log('\n▶ Step 4: prov_lineage')

  // Query 1: Where did the buyer's grain come from?
  console.log('\n  Query: "Where did GrainMill\'s grain come from?"')
  const grainLineage = traceLineage({
    document: constructed.document,
    entity: 'farm:buyer-delivery',
    direction: 'ancestors',
  })
  console.log(`  Chain (${grainLineage.depth} steps):`)
  for (const id of grainLineage.chain) {
    console.log(`    ← ${id}`)
  }

  // Query 2: What was the pesticide's journey?
  console.log('\n  Query: "Trace the pesticide supply chain"')
  const pesticideLineage = traceLineage({
    document: constructed.document,
    entity: 'sc:delivery-to-farm',
    direction: 'ancestors',
  })
  console.log(`  Chain (${pesticideLineage.depth} steps):`)
  for (const id of pesticideLineage.chain) {
    console.log(`    ← ${id}`)
  }

  // Query 3: What was the ML model's lineage?
  console.log('\n  Query: "Where did the weed detection model come from?"')
  const mlLineage = traceLineage({
    document: constructed.document,
    entity: 'ml:weed-map-B3-20260526',
    direction: 'ancestors',
  })
  console.log(`  Chain (${mlLineage.depth} steps):`)
  for (const id of mlLineage.chain) {
    console.log(`    ← ${id}`)
  }

  // Query 4: What downstream effects did the field have?
  console.log('\n  Query: "What was field B3 used for?"')
  const fieldDescendants = traceLineage({
    document: constructed.document,
    entity: 'farm:field-B3',
    direction: 'descendants',
  })
  console.log(`  Descendants (${fieldDescendants.depth} steps):`)
  for (const id of fieldDescendants.chain) {
    console.log(`    → ${id}`)
  }

  // ============================================================
  // STEP 5: Agent calls prov_retrieve (verify stored record)
  // ============================================================

  console.log('\n▶ Step 5: prov_retrieve')
  const retrieved = await retrieve(storeDir, { reference: stored.reference })
  console.log(`  Retrieved: ${retrieved.metadata.id}`)
  console.log(`  Size: ${retrieved.metadata.size} bytes`)

  // Verify it's identical
  const retrievedParsed = JSON.parse(retrieved.record)
  const originalParsed = JSON.parse(constructed.document)
  console.log(`  Entities match: ${Object.keys(retrievedParsed.entity).length === Object.keys(originalParsed.entity).length}`)

  // ============================================================
  // STEP 6: Agent calls prov_serialize (compact for transmission)
  // ============================================================

  console.log('\n▶ Step 6: prov_serialize (compact)')
  const compact = serializeDocument({
    document: constructed.document,
    pretty: false,
  })
  console.log(`  Compact size: ${compact.output.length} bytes`)
  console.log(`  Pretty size: ${constructed.document.length} bytes`)
  console.log(`  Compression: ${Math.round((1 - compact.output.length / constructed.document.length) * 100)}%`)

  // ============================================================
  // STEP 7: List all stored records
  // ============================================================

  console.log('\n▶ Step 7: prov_list')
  const listed = await list(storeDir)
  console.log(`  Records in store: ${listed.total}`)
  for (const entry of listed.references) {
    console.log(`    ${entry.id} (${entry.size} bytes, ${entry.created})`)
  }

  // ============================================================
  // SUMMARY
  // ============================================================

  console.log('\n═══════════════════════════════════════════════════')
  console.log(' SUMMARY: What the provenance proves')
  console.log('═══════════════════════════════════════════════════')
  console.log()
  console.log(' 🌾 FULL CHAIN: raw chemical → formulated product → QC batch')
  console.log('    → delivered to farm → ML weed scan → targeted spray')
  console.log('    → treated field → harvest → buyer delivery')
  console.log()
  console.log(' 🤖 ML IMPACT: Weed detection reduced spraying by 62%')
  console.log('    (3.0 L/ha standard → 1.14 L/ha targeted)')
  console.log('    Residue: 0.008 mg/kg (vs 0.02 without targeting)')
  console.log()
  console.log(' 📋 ACCOUNTABILITY:')
  console.log('    Robot-07 → Ana Primer (licensed) → Soncna Polja d.o.o.')
  console.log('    QC Inspector Max Mueller → AcmeChem GmbH')
  console.log()
  console.log(' 📊 STATS:')
  console.log(`    ${constructed.stats.entities} entities, ${constructed.stats.activities} activities`)
  console.log(`    ${constructed.stats.agents} agents, ${constructed.stats.relations} relations`)
  console.log(`    Valid W3C PROV-JSON: ${validation.valid}`)
  console.log(`    Stored at: ${stored.reference}`)
}

main().catch(console.error)
