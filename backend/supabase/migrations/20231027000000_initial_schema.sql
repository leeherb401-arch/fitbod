-- Initial Schema for CoreUnity

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users table (Supabase usually handles auth.users, but we can have a public profile)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Integrations (OAuth tokens)
CREATE TYPE integration_provider AS ENUM ('fitbit', 'google_fit', 'garmin', 'apple_health');
CREATE TYPE integration_status AS ENUM ('active', 'expired', 'revoked');

CREATE TABLE IF NOT EXISTS public.integrations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    provider integration_provider NOT NULL,
    provider_user_id TEXT, -- User ID in the external system
    access_token TEXT NOT NULL, -- Should be encrypted in a real app
    refresh_token TEXT,
    expires_at TIMESTAMPTZ,
    scopes TEXT[],
    status integration_status DEFAULT 'active',
    last_sync_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, provider)
);

-- 3. Health Metrics (Unified)
CREATE TYPE metric_type AS ENUM (
    'steps', 
    'heart_rate', 
    'sleep_duration', 
    'weight', 
    'calories_burned', 
    'blood_glucose', 
    'spo2',
    'active_minutes'
);

CREATE TABLE IF NOT EXISTS public.health_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    type metric_type NOT NULL,
    value DOUBLE PRECISION NOT NULL,
    unit TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    end_timestamp TIMESTAMPTZ, -- For durations
    source integration_provider NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for efficient querying by user and time
CREATE INDEX IF NOT EXISTS idx_health_metrics_user_time ON public.health_metrics(user_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_health_metrics_type_time ON public.health_metrics(type, timestamp DESC);

-- 4. Activities
CREATE TABLE IF NOT EXISTS public.activities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    activity_type TEXT NOT NULL, -- e.g., 'running', 'cycling'
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    duration_seconds INTEGER,
    distance_meters DOUBLE PRECISION,
    calories DOUBLE PRECISION,
    source integration_provider NOT NULL,
    raw_data JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activities_user_time ON public.activities(user_id, start_time DESC);

-- RLS (Row Level Security) - Basic setup
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;

-- Simple policies: Users can only see their own data
CREATE POLICY "Users can view their own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can manage their own integrations" ON public.integrations 
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own health metrics" ON public.health_metrics 
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own health metrics" ON public.health_metrics 
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own activities" ON public.activities 
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own activities" ON public.activities 
    FOR INSERT WITH CHECK (auth.uid() = user_id);
