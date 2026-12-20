CREATE TABLE public.store_planned_closures (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    start_date date NOT NULL,
    end_date date NOT NULL,

    message_da text,
    message_en text,

    is_active boolean NOT NULL DEFAULT true,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT valid_closure_dates
        CHECK (end_date >= start_date),

    CONSTRAINT valid_closure_messages
        CHECK (
            length(coalesce(message_da, '')) <= 500
            AND length(coalesce(message_en, '')) <= 500
        ),

    CONSTRAINT no_overlapping_active_closures
        EXCLUDE USING gist (
            daterange(start_date, end_date, '[]') WITH &&
        )
        WHERE (is_active)
);

CREATE INDEX store_planned_closures_dates_idx
ON public.store_planned_closures (
    start_date,
    end_date
)
WHERE is_active = true;

ALTER TABLE public.store_planned_closures
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.store_planned_closures
FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE
ON TABLE public.store_planned_closures
TO service_role;
