/**
 * User Story: Autonomous Robot Pesticide Spraying Provenance
 *
 * Scenario: A farm uses autonomous spray robots. Regulators and buyers
 * need full traceability of what was sprayed, where, when, by which
 * machine, and who authorized it.
 *
 * Run: npx tsx examples/agriculture-spray.ts
 */

import { ProvDocument } from '../packages/lib/src/index.js'

const doc = new ProvDocument()
doc.addPrefix('farm', 'http://example-farm.eu/ns/')
doc.addPrefix('prov', 'http://www.w3.org/ns/prov#')
doc.addPrefix('geo', 'http://www.opengis.net/ont/geosparql#')

// ============================================================
// ENTITIES — the things involved
// ============================================================

// The field before spraying
doc.entity('farm:field-B3', {
  'prov:type': 'farm:AgriculturalParcel',
  'farm:parcelId': 'B3',
  'farm:crop': 'wheat',
  'farm:area_ha': 2.5,
  'farm:location': 'POINT(14.505 46.051)',  // WGS84, Slovenia
})

// The pesticide product used
doc.entity('farm:glyphosate-batch-2026-04', {
  'prov:type': 'farm:PesticideProduct',
  'farm:activeIngredient': 'Glyphosate',
  'farm:concentration': '360 g/L',
  'farm:batchNumber': 'GLY-2026-04-1182',
  'farm:manufacturer': 'AcmeChem GmbH',
  'farm:registrationNumber': 'EU/2024/1234',
  'farm:expiryDate': '2027-04-01',
})

// The field AFTER spraying (treated state)
doc.entity('farm:field-B3-treated-20260526', {
  'prov:type': 'farm:TreatedParcel',
  'farm:parcelId': 'B3',
  'farm:treatmentDate': '2026-05-26',
  'farm:withholdingPeriod_days': 14,
  'farm:earliestHarvest': '2026-06-09',
  'farm:dosage_L_per_ha': 3.0,
  'farm:totalVolume_L': 7.5,
})

// The spray log (machine-generated report)
doc.entity('farm:spray-log-20260526-B3', {
  'prov:type': 'farm:SprayLog',
  'farm:format': 'ISO 11783 (ISOBUS)',
  'farm:fileSize_kb': 847,
  'farm:gpsTrackPoints': 1247,
  'farm:coveragePercent': 98.7,
})

// Sensor data from the robot
doc.entity('farm:sensor-data-20260526-robot07', {
  'prov:type': 'farm:SensorData',
  'farm:sensors': ['wind_speed', 'temperature', 'humidity', 'nozzle_pressure', 'gps'],
  'farm:samplingRate_hz': 10,
  'farm:windSpeed_avg_ms': 2.3,
  'farm:temperature_avg_C': 18.5,
  'farm:humidity_avg_pct': 65,
})

// The harvested crop (months later)
doc.entity('farm:harvest-B3-2026', {
  'prov:type': 'farm:HarvestedCrop',
  'farm:crop': 'wheat',
  'farm:harvestDate': '2026-08-15',
  'farm:yield_t_per_ha': 6.2,
  'farm:residueTest': 'PASS',
  'farm:residueLevel_mg_per_kg': 0.02,
  'farm:mrl_mg_per_kg': 10.0,  // Maximum Residue Level
})

// ============================================================
// ACTIVITIES — what happened
// ============================================================

// The spray mission
doc.activity('farm:spray-mission-20260526-B3', {
  'prov:type': 'farm:SprayMission',
  startTime: '2026-05-26T08:00:00Z',
  endTime: '2026-05-26T09:30:00Z',
  'farm:missionId': 'SM-2026-0526-003',
  'farm:method': 'autonomous',
  'farm:speed_km_h': 8,
  'farm:nozzleType': 'AI110-03',
  'farm:sprayHeight_cm': 50,
  'farm:weatherCheck': 'PASS',
})

// The harvest (months later)
doc.activity('farm:harvest-20260815-B3', {
  'prov:type': 'farm:HarvestActivity',
  startTime: '2026-08-15T06:00:00Z',
  endTime: '2026-08-15T14:00:00Z',
})

// ============================================================
// AGENTS — who/what is responsible
// ============================================================

// The autonomous robot
doc.agent('farm:robot-07', {
  'prov:type': 'prov:SoftwareAgent',
  'farm:model': 'AgBot Sprayer X3',
  'farm:serialNumber': 'ABX3-2024-0712',
  'farm:softwareVersion': '4.2.1',
  'farm:lastCalibration': '2026-05-20',
  'farm:certificationId': 'EU-MACH-2024-5678',
})

// The farm operator who authorized the mission
doc.agent('farm:operator-ana', {
  'prov:type': 'prov:Person',
  'farm:name': 'Ana Primer',
  'farm:role': 'Farm Manager',
  'farm:licenseNumber': 'SI-PPP-2024-0891',  // pesticide application license
})

// The farm itself
doc.agent('farm:soncna-polja', {
  'prov:type': 'prov:Organization',
  'farm:name': 'Soncna Polja d.o.o.',
  'farm:registrationNumber': 'SI-FARM-1234',
  'farm:location': 'Celje, Slovenia',
})

// The pesticide supplier
doc.agent('farm:acmechem', {
  'prov:type': 'prov:Organization',
  'farm:name': 'AcmeChem GmbH',
  'farm:country': 'DE',
})

// ============================================================
// RELATIONS — the provenance chain
// ============================================================

// Spray mission relationships
doc.wasAssociatedWith('farm:spray-mission-20260526-B3', 'farm:robot-07')        // robot did the spraying
doc.wasAssociatedWith('farm:spray-mission-20260526-B3', 'farm:operator-ana')    // operator authorized
doc.used('farm:spray-mission-20260526-B3', 'farm:field-B3')                      // sprayed this field
doc.used('farm:spray-mission-20260526-B3', 'farm:glyphosate-batch-2026-04')     // using this pesticide

// What the spray mission produced
doc.wasGeneratedBy('farm:field-B3-treated-20260526', 'farm:spray-mission-20260526-B3')
doc.wasGeneratedBy('farm:spray-log-20260526-B3', 'farm:spray-mission-20260526-B3')
doc.wasGeneratedBy('farm:sensor-data-20260526-robot07', 'farm:spray-mission-20260526-B3')

// Derivation chains
doc.wasDerivedFrom('farm:field-B3-treated-20260526', 'farm:field-B3')            // treated field from original
doc.wasDerivedFrom('farm:field-B3-treated-20260526', 'farm:glyphosate-batch-2026-04') // and from pesticide

// Harvest chain (months later)
doc.wasGeneratedBy('farm:harvest-B3-2026', 'farm:harvest-20260815-B3')
doc.used('farm:harvest-20260815-B3', 'farm:field-B3-treated-20260526')
doc.wasDerivedFrom('farm:harvest-B3-2026', 'farm:field-B3-treated-20260526')     // crop from treated field

// Attribution and delegation
doc.wasAttributedTo('farm:spray-log-20260526-B3', 'farm:robot-07')               // robot authored the log
doc.wasAttributedTo('farm:glyphosate-batch-2026-04', 'farm:acmechem')            // supplier provided pesticide
doc.actedOnBehalfOf('farm:robot-07', 'farm:operator-ana')                         // robot acts on behalf of operator
doc.actedOnBehalfOf('farm:operator-ana', 'farm:soncna-polja')                   // operator acts on behalf of farm

// ============================================================
// VALIDATE & OUTPUT
// ============================================================

const result = doc.validate()
console.log('=== Validation ===')
console.log('Valid:', result.valid)
console.log('Stats:', JSON.stringify(result.stats, null, 2))
if (result.violations.length > 0) {
  console.log('Violations:', result.violations)
}

console.log('\n=== PROV-JSON Output ===')
console.log(doc.serialize('prov-json'))

// ============================================================
// QUERY: Trace the harvest back to its origins
// ============================================================
console.log('\n=== Lineage: Where did this crop come from? ===')
const derivations = [...doc.derivations.values()]
function traceBack(entityId: string, depth = 0): void {
  const prefix = '  '.repeat(depth)
  const entity = doc.getEntity(entityId)
  const type = entity?.getAttribute('prov:type') || 'unknown'
  console.log(`${prefix}← ${entityId} (${type})`)
  for (const d of derivations) {
    if (d.generatedEntity === entityId) {
      traceBack(d.usedEntity, depth + 1)
    }
  }
}
traceBack('farm:harvest-B3-2026')
