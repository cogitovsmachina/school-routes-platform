import { createClient } from '@supabase/supabase-js';
import localSchoolsData from '@/data/schools_geocoded.json';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Create client conditionally
const supabase = supabaseUrl && supabaseAnonKey 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : null;

export interface School {
  id: number;
  school_name: string;
  sector: string;
  address: string;
  colonia: string;
  alcaldia: string;
  cp: string;
  zone: string;
  supervisor: string;
  turno: string;
  director: string;
  phone: string;
  email: string;
  lat: number;
  lon: number;
}

export async function getSchools(): Promise<School[]> {
  if (!supabase) {
    console.log('Supabase client not initialized (missing environment variables). Falling back to local geocoded JSON.');
    return localSchoolsData as School[];
  }
  
  try {
    const { data, error } = await supabase
      .from('schools')
      .select('*')
      .order('id', { ascending: true });
      
    if (error) {
      console.warn('Error fetching from Supabase, falling back to local JSON:', error.message);
      return localSchoolsData as School[];
    }
    
    if (!data || data.length === 0) {
      console.log('Supabase returned empty schools table. Falling back to local JSON.');
      return localSchoolsData as School[];
    }
    
    // Map database columns to our interface if necessary (in this case they match)
    return data.map(item => ({
      id: item.id,
      school_name: item.school_name,
      sector: item.sector,
      address: item.address,
      colonia: item.colonia,
      alcaldia: item.alcaldia,
      cp: item.cp,
      zone: item.zone,
      supervisor: item.supervisor,
      turno: item.turno,
      director: item.director,
      phone: item.phone,
      email: item.email,
      lat: item.lat,
      lon: item.lon
    }));
  } catch (err: any) {
    console.error('Unhandled database error, falling back to local JSON:', err);
    return localSchoolsData as School[];
  }
}
