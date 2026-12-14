SELECT c.path, c.title, c.summary, c.public_place, c.topic, c.published_at, c.updated_at,
       CASE WHEN p.search_approved_at BETWEEN c.updated_at AND :as_of
            THEN 'index,follow' ELSE 'noindex,follow' END AS robots
FROM public_cases c JOIN case_page p USING (path)
WHERE c.updated_at <= :as_of AND length(trim(p.reviewer_ref)) > 0
  AND length(trim(c.title)) > 0 AND length(trim(c.summary)) > 0;
