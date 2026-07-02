const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Load environment variables from .env.local if present
try {
  const envPath = path.resolve(__dirname, '../.env.local');
  if (fs.existsSync(envPath)) {
    const envConfig = fs.readFileSync(envPath, 'utf8');
    envConfig.split('\n').forEach(line => {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (match) {
        const key = match[1].trim();
        let value = match[2].trim();
        // Remove quotes if present
        if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
        if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
        process.env[key] = value;
      }
    });
  }
} catch (err) {
  console.log('No .env.local loaded, relying on environment variables.');
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
// Use service role key to bypass RLS for seeding
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Error: Please set NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY in your environment or .env.local file.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function seed() {
  console.log('Reading geocoded schools data...');
  const jsonPath = path.resolve(__dirname, '../src/data/schools_geocoded.json');
  if (!fs.existsSync(jsonPath)) {
    console.error(`Error: Schools data not found at ${jsonPath}`);
    process.exit(1);
  }
  
  const rawData = fs.readFileSync(jsonPath, 'utf8');
  const schools = JSON.parse(rawData);
  console.log(`Loaded ${schools.length} schools.`);
  
  console.log('Clearing existing schools in database...');
  const { error: deleteError } = await supabase
    .from('schools')
    .delete()
    .neq('id', 0); // Delete all rows
    
  if (deleteError) {
    console.error('Warning clearing table:', deleteError.message);
  } else {
    console.log('Existing schools cleared.');
  }

  // Format data for Supabase
  const rows = schools.map(s => ({
    school_name: s.school_name,
    sector: s.sector,
    address: s.address,
    colonia: s.colonia,
    alcaldia: s.alcaldia,
    cp: s.cp,
    zone: s.zone,
    supervisor: s.supervisor,
    turno: s.turno,
    director: s.director,
    phone: s.phone,
    email: s.email,
    lat: s.lat,
    lon: s.lon
  }));

  console.log(`Inserting ${rows.length} rows into Supabase...`);
  // Insert in batches of 50 to avoid limits
  const batchSize = 50;
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const { error } = await supabase.from('schools').insert(batch);
    if (error) {
      console.error(`Error inserting batch starting at index ${i}:`, error.message);
      process.exit(1);
    }
    console.log(`Inserted batch ${i} to ${Math.min(i + batchSize, rows.length)}`);
  }
  
  console.log('Seeding completed successfully!');
}

seed().catch(err => {
  console.error('Unhandled seeding error:', err);
  process.exit(1);
});
