require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// PostgreSQL pool configuration (connects to Azure PostgreSQL Flexible Server when available)
const dbEnabled = Boolean(process.env.PGHOST && process.env.PGUSER && process.env.PGDATABASE);
let pool = null;
let dbConnected = false;

if (dbEnabled) {
  pool = new Pool({
    host: process.env.PGHOST,
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    database: process.env.PGDATABASE,
    ssl: process.env.PGSSL === 'false' ? false : { rejectUnauthorized: false },
    connectionTimeoutMillis: 4000
  });

  (async () => {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS telemetry_snapshots (
          id SERIAL PRIMARY KEY,
          unit_name VARCHAR(64) NOT NULL,
          net_generation_mw NUMERIC(8,2) NOT NULL,
          steam_temp_c NUMERIC(8,2) NOT NULL,
          steam_pressure_bar NUMERIC(8,2) NOT NULL,
          cycle_efficiency_pct NUMERIC(6,2) NOT NULL,
          unit_health_pct NUMERIC(6,2) NOT NULL,
          grid_freq_hz NUMERIC(6,2) NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
      `);
      dbConnected = true;
      console.log('Connected to PostgreSQL and initialized telemetry_snapshots table.');
    } catch (err) {
      dbConnected = false;
      console.warn('PostgreSQL unavailable, running with live SCADA simulator:', err.message);
    }
  })();
}

// In-memory snapshot history fallback
const memorySnapshots = [];

function jitter(base, delta, decimals = 1) {
  const val = base + (Math.random() * 2 - 1) * delta;
  return Number(val.toFixed(decimals));
}

function buildLiveTelemetry() {
  const netMw = jitter(660.0, 1.4, 1);
  const steamTemp = jitter(542.0, 0.8, 1);
  const steamPressure = jitter(175.4, 0.5, 1);
  const efficiency = jitter(41.8, 0.15, 1);
  const heatRate = Math.round(8140 + (Math.random() * 2 - 1) * 18);
  const unitHealth = jitter(99.8, 0.1, 1);
  const gridFreq = jitter(50.0, 0.02, 2);
  const coalTph = jitter(245.0, 2.2, 1);
  const coalMoisture = jitter(86.5, 0.4, 1);
  const furnaceTemp = Math.round(1180 + (Math.random() * 2 - 1) * 6);
  const boilerFlow = Math.round(1850 + (Math.random() * 2 - 1) * 12);
  const flueNox = Math.round(138 + (Math.random() * 2 - 1) * 3);
  const turbineRpm = Math.round(3000 + (Math.random() * 2 - 1) * 2);
  const turbineVib = jitter(1.25, 0.04, 2);
  const condenserVac = jitter(-94.1, 0.2, 1);
  const riverTemp = jitter(21.5, 0.2, 1);
  const coolingFlow = Math.round(54000 + (Math.random() * 2 - 1) * 250);
  const transformerKv = jitter(400.0, 0.4, 1);
  const transformerMva = Math.round(720 + (Math.random() * 2 - 1) * 5);

  const nodes = [
    {
      id: 'coal-feeder',
      category: '1. FUEL & COMBUSTION',
      cycle: 'Rankine Steam Loop',
      name: 'Coal Feeder & Silo',
      kks: '10HFC01',
      subtitle: 'Stockpile & Pulverizer',
      value: `${Math.round(coalTph)} T/h`,
      numericValue: coalTph,
      unit: 'T/h',
      status: 'normal',
      details: { feedRate: `${coalTph.toFixed(1)} T/h`, bunkerLevel: `${coalMoisture}%`, millsOnline: '5 / 6 Active' }
    },
    {
      id: 'combustion-furnace',
      category: '1. FUEL & COMBUSTION',
      cycle: 'Rankine Steam Loop',
      name: 'Combustion Furnace',
      kks: '10HAH01',
      subtitle: '1,180°C Fireball Core',
      value: `${furnaceTemp.toLocaleString()} °C`,
      numericValue: furnaceTemp,
      unit: '°C',
      status: 'normal',
      details: { coreTemp: `${furnaceTemp}°C`, steamFlow: `${boilerFlow.toLocaleString()} T/h`, excessO2: '3.2%' }
    },
    {
      id: 'flue-stack',
      category: '1. FUEL & COMBUSTION',
      cycle: 'Rankine Steam Loop',
      name: 'Flue Stack & Scrubber',
      kks: '10HNA01',
      subtitle: 'Low-NOx CEMS Clean',
      value: `${flueNox} mg/Nm³`,
      numericValue: flueNox,
      unit: 'mg/Nm³',
      status: 'normal',
      details: { noxEmission: `${flueNox} mg/Nm³`, soxRemoval: '98.4%', stackDraft: '-120 Pa' }
    },
    {
      id: 'superheated-boiler',
      category: '2. STEAM GENERATION',
      cycle: 'Rankine Steam Loop',
      name: 'Superheated Boiler',
      kks: '10HAC01',
      subtitle: 'Once-Through Coils',
      value: `${steamPressure.toFixed(1)} bar`,
      numericValue: steamPressure,
      unit: 'bar',
      status: 'normal',
      details: { pressure: `${steamPressure.toFixed(1)} bar`, evapFlow: `${boilerFlow} T/h`, drumState: 'Supercritical' }
    },
    {
      id: 'main-steam-header',
      category: '2. STEAM GENERATION',
      cycle: 'Rankine Steam Loop',
      name: 'Main Steam Header',
      kks: '10LBA01',
      subtitle: '542°C High-Pressure',
      value: `${steamTemp.toFixed(1)} °C`,
      numericValue: steamTemp,
      unit: '°C',
      status: 'normal',
      details: { temperature: `${steamTemp.toFixed(1)} °C`, pressure: `${steamPressure.toFixed(1)} bar`, valvePosition: '94.2%' }
    },
    {
      id: 'steam-turbine',
      category: '3. TURBOGENERATOR',
      cycle: 'Turbogenerator',
      name: 'Steam Turbine (HP/LP)',
      kks: '10MAA01',
      subtitle: '3,000 RPM 50Hz Sync',
      value: `${turbineRpm.toLocaleString()} RPM`,
      numericValue: turbineRpm,
      unit: 'RPM',
      status: 'normal',
      details: { speed: `${turbineRpm.toLocaleString()} RPM`, vibration: `${turbineVib} mm/s`, bearingTemp: '68.4 °C' }
    },
    {
      id: 'electric-generator',
      category: '3. TURBOGENERATOR',
      cycle: 'Turbogenerator',
      name: 'Electric Generator',
      kks: '10MKA01',
      subtitle: '660 MW Active Power',
      value: `${netMw.toFixed(1)} MW`,
      numericValue: netMw,
      unit: 'MW',
      status: 'normal',
      details: { activePower: `${netMw.toFixed(1)} MW`, powerFactor: '0.92 cosφ', statorCooling: 'H2 4.0 bar' }
    },
    {
      id: 'surface-condenser',
      category: '3. TURBOGENERATOR',
      cycle: 'Cooling & Water',
      name: 'Surface Condenser',
      kks: '10MAG01',
      subtitle: 'Vacuum Exhaust Recovery',
      value: `${condenserVac.toFixed(1)} kPa`,
      numericValue: condenserVac,
      unit: 'kPa',
      status: 'normal',
      details: { vacuum: `${condenserVac.toFixed(1)} kPa`, hotwellTemp: '34.2 °C', condensateFlow: '1,420 T/h' }
    },
    {
      id: 'river-intake',
      category: '4. SUBSTATION & GRID',
      cycle: 'Cooling & Water',
      name: 'River Cooling Intake',
      kks: '10PAB01',
      subtitle: 'Raw Water Supply',
      value: `${riverTemp.toFixed(1)} °C`,
      numericValue: riverTemp,
      unit: '°C',
      status: 'normal',
      details: { intakeTemp: `${riverTemp.toFixed(1)} °C`, circulationFlow: `${coolingFlow.toLocaleString()} m³/h`, pumpsOnline: '3 / 3 Running' }
    },
    {
      id: 'cooling-water',
      category: '2. STEAM GENERATION',
      cycle: 'Cooling & Water',
      name: 'Condenser Cooling Water',
      kks: '10PAC01',
      subtitle: 'Closed-Loop Circulating',
      value: `${coolingFlow.toLocaleString()} m³/h`,
      numericValue: coolingFlow,
      unit: 'm³/h',
      status: 'normal',
      details: { flowRate: `${coolingFlow.toLocaleString()} m³/h`, deltaT: '8.4 °C', pumpHead: '2.4 bar' }
    },
    {
      id: 'step-up-transformer',
      category: '4. SUBSTATION & GRID',
      cycle: 'Substation Grid',
      name: 'Step-Up Transformer',
      kks: '10BAT01',
      subtitle: '400 kV Transmission',
      value: `${transformerKv.toFixed(1)} kV`,
      numericValue: transformerKv,
      unit: 'kV',
      status: 'normal',
      details: { hvVoltage: `${transformerKv.toFixed(1)} kV`, rating: `${transformerMva} MVA`, oilTemp: '56.1 °C' }
    },
    {
      id: 'grid-lines',
      category: '4. SUBSTATION & GRID',
      cycle: 'Substation Grid',
      name: '400 kV Grid Lines',
      kks: '400KV-01',
      subtitle: 'National Grid Bus',
      value: `${gridFreq.toFixed(2)} Hz`,
      numericValue: gridFreq,
      unit: 'Hz',
      status: 'normal',
      details: { frequency: `${gridFreq.toFixed(2)} Hz`, syncStatus: '50.00 Hz Sync', breakerState: 'CLOSED' }
    }
  ];

  return {
    unit: 'Unit 1 • 660 MW Live',
    status: 'Synchronized',
    timestamp: new Date().toISOString(),
    dbConnected,
    kpis: {
      netGenerationMw: netMw,
      baseLoadPct: 100,
      steamTempC: steamTemp,
      steamPressureBar: steamPressure,
      cycleEfficiencyPct: efficiency,
      heatRateKjKwh: heatRate,
      unitHealthPct: unitHealth,
      gridFreqHz: gridFreq
    },
    schematic: {
      coalTph,
      coalLoadPct: coalMoisture,
      flueNox,
      furnaceTemp,
      boilerFlow,
      steamTemp,
      steamPressure,
      turbineRpm,
      turbineVib,
      generatorMw: netMw,
      gridFreq,
      transformerKv,
      transformerMva,
      condenserVac,
      riverTemp,
      coolingFlow
    },
    nodes
  };
}

app.get('/api/health', async (req, res) => {
  res.json({
    status: 'ok',
    service: 'NextOps Thermal Power Digital Twin Backend',
    dbConnected,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/telemetry', (req, res) => {
  res.json(buildLiveTelemetry());
});

app.get('/api/nodes', (req, res) => {
  const telemetry = buildLiveTelemetry();
  res.json({ count: telemetry.nodes.length, nodes: telemetry.nodes });
});

app.post('/api/snapshots', async (req, res) => {
  const t = buildLiveTelemetry();
  if (pool && dbConnected) {
    try {
      const result = await pool.query(
        `INSERT INTO telemetry_snapshots (unit_name, net_generation_mw, steam_temp_c, steam_pressure_bar, cycle_efficiency_pct, unit_health_pct, grid_freq_hz)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [
          'Unit 1',
          t.kpis.netGenerationMw,
          t.kpis.steamTempC,
          t.kpis.steamPressureBar,
          t.kpis.cycleEfficiencyPct,
          t.kpis.unitHealthPct,
          t.kpis.gridFreqHz
        ]
      );
      return res.status(201).json({ source: 'postgresql', snapshot: result.rows[0] });
    } catch (err) {
      console.warn('Failed to write snapshot to PostgreSQL:', err.message);
    }
  }
  const item = { id: memorySnapshots.length + 1, ...t.kpis, created_at: t.timestamp };
  memorySnapshots.unshift(item);
  if (memorySnapshots.length > 25) memorySnapshots.pop();
  res.status(201).json({ source: 'memory', snapshot: item });
});

app.get('/api/snapshots', async (req, res) => {
  if (pool && dbConnected) {
    try {
      const result = await pool.query('SELECT * FROM telemetry_snapshots ORDER BY created_at DESC LIMIT 20');
      return res.json({ source: 'postgresql', snapshots: result.rows });
    } catch (err) {
      console.warn('Failed to read snapshots from PostgreSQL:', err.message);
    }
  }
  res.json({ source: 'memory', snapshots: memorySnapshots });
});

app.post('/api/copilot', (req, res) => {
  const question = String(req.body?.question || '').trim().toLowerCase();
  const t = buildLiveTelemetry();
  let answer = `Unit 1 is operating steadily at ${t.kpis.netGenerationMw} MW (100% Base Load) with ${t.kpis.cycleEfficiencyPct}% cycle efficiency and ${t.kpis.unitHealthPct}% unit health.`;

  if (question.includes('steam') || question.includes('boiler') || question.includes('temp')) {
    answer = `Main Steam Header (10LBA01) is at ${t.kpis.steamTempC}°C and ${t.kpis.steamPressureBar} bar. Boiler furnace (10HAH01) core temperature is ${t.schematic.furnaceTemp}°C producing ${t.schematic.boilerFlow} T/h supercritical steam.`;
  } else if (question.includes('turbine') || question.includes('rpm') || question.includes('vib')) {
    answer = `Steam Turbine (10MAA01) is synchronized at ${t.schematic.turbineRpm} RPM (${t.kpis.gridFreqHz} Hz) with shaft vibration at ${t.schematic.turbineVib} mm/s — well below the 2.8 mm/s alarm threshold.`;
  } else if (question.includes('condenser') || question.includes('cooling') || question.includes('river') || question.includes('vacuum')) {
    answer = `Surface Condenser (10MAG01) vacuum is ${t.schematic.condenserVac} kPa. River cooling intake (10PAB01) is ${t.schematic.riverTemp}°C supplying ${t.schematic.coolingFlow.toLocaleString()} m³/h circulating water.`;
  } else if (question.includes('coal') || question.includes('emission') || question.includes('nox') || question.includes('chimney')) {
    answer = `Coal Feeder (10HFC01) is supplying ${t.schematic.coalTph} T/h (${t.schematic.coalLoadPct}% load). Low-NOx CEMS stack (10HNA01) is clean at ${t.schematic.flueNox} mg/Nm³.`;
  } else if (question.includes('grid') || question.includes('transformer') || question.includes('400')) {
    answer = `Step-Up Transformer (10BAT01) is stepping generator output to ${t.schematic.transformerKv} kV (${t.schematic.transformerMva} MVA capacity), synchronized to the 400 kV National Grid at ${t.kpis.gridFreqHz} Hz.`;
  }

  res.json({
    agent: 'NextOps Copilot • SCADA LangChain Agent',
    timestamp: t.timestamp,
    answer,
    kpis: t.kpis
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`NextOps Backend API listening on port ${PORT} (PostgreSQL enabled=${dbEnabled})`);
});

