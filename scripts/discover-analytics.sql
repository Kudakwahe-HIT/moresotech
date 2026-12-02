-- First-party funnel, last 30 days. Intent events are not successful conversions.
-- Browser counts are pseudonymous visitors; account counts use confirmed profile IDs.
SELECT name,
       count(*) AS events,
       count(DISTINCT visitor_key) AS browsers,
       count(DISTINCT profile_id) AS accounts
FROM discover_events
WHERE created_at >= now() - interval '30 days'
GROUP BY name ORDER BY name;

-- Activity attribution is the last completed activity at application creation/submission.
-- It describes assisted conversions, rather than proving a causal conversion lift.
SELECT activity_id,
       count(DISTINCT visitor_key) FILTER (WHERE name = 'activity_started') AS started,
       count(DISTINCT visitor_key) FILTER (WHERE name = 'activity_completed') AS completed,
       count(DISTINCT profile_id) FILTER (WHERE name = 'application_started') AS applicants_started,
       count(DISTINCT profile_id) FILTER (WHERE name = 'application_submitted') AS applicants_submitted
FROM discover_events
WHERE created_at >= now() - interval '30 days' AND activity_id IS NOT NULL
GROUP BY activity_id ORDER BY activity_id;

-- Daily counts; daily view/intent events are deduplicated per browser and activity.
SELECT date_trunc('day', created_at AT TIME ZONE 'UTC') AS day, name,
       count(DISTINCT visitor_key) AS browsers,
       count(DISTINCT profile_id) AS accounts
FROM discover_events
WHERE created_at >= now() - interval '30 days'
GROUP BY day, name ORDER BY day DESC, name;
