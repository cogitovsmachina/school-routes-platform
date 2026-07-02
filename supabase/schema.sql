-- Create schools table
CREATE TABLE IF NOT EXISTS public.schools (
    id SERIAL PRIMARY KEY,
    school_name TEXT NOT NULL,
    sector TEXT NOT NULL,
    address TEXT,
    colonia TEXT,
    alcaldia TEXT,
    cp TEXT,
    zone TEXT,
    supervisor TEXT,
    turno TEXT,
    director TEXT,
    phone TEXT,
    email TEXT,
    lat DOUBLE PRECISION NOT NULL,
    lon DOUBLE PRECISION NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;

-- Create policy to allow public read access
CREATE POLICY "Allow public read access" ON public.schools
    FOR SELECT TO public USING (true);

-- Create policy to allow authenticated insert/update/delete for admin operations
CREATE POLICY "Allow service_role full access" ON public.schools
    FOR ALL TO service_role USING (true) WITH CHECK (true);
