CREATE FUNCTION public.my_practice_workplace_info(p_class uuid DEFAULT NULL)
RETURNS TABLE(workplace_name text,workplace_address text,company_name text,contact_name text,contact text,valid_from date,valid_to date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  WITH own_placement AS (
    SELECT p.id,p.school_id,p.class_id,p.workplace_id,p.valid_from,p.valid_to
    FROM public.practice_placements p
    JOIN public.classes c ON c.id=p.class_id AND c.school_id=p.school_id
    WHERE p.student_id=(select auth.uid())
      AND (p_class IS NULL OR p.class_id=p_class)
      AND p.ended_at IS NULL
      AND p.valid_from<=(now() AT TIME ZONE 'Europe/Prague')::date
      AND p.valid_to>=(now() AT TIME ZONE 'Europe/Prague')::date
      AND public.practice_rotation_member(p.class_id)
      AND public.practice_student_active((select auth.uid()),p.class_id,(now() AT TIME ZONE 'Europe/Prague')::date)
      AND public.school_module_active(c.school_id,'practice_diary')
    ORDER BY p.created_at DESC,p.id DESC
    LIMIT 1
  )
  SELECT w.name,w.address,co.name,ct.name,ct.contact,p.valid_from,p.valid_to
  FROM own_placement p
  JOIN public.practice_workplaces w ON w.id=p.workplace_id AND w.school_id=p.school_id AND w.archived_at IS NULL
  JOIN public.practice_companies co ON co.id=w.company_id AND co.school_id=p.school_id AND co.archived_at IS NULL
  LEFT JOIN LATERAL (
    SELECT c.name,c.contact
    FROM public.practice_workplace_contacts c
    WHERE c.workplace_id=w.id AND c.school_id=p.school_id
      AND c.valid_from<=(now() AT TIME ZONE 'Europe/Prague')::date
      AND (c.valid_to IS NULL OR c.valid_to>=(now() AT TIME ZONE 'Europe/Prague')::date)
    ORDER BY c.valid_from DESC,c.created_at DESC,c.id DESC
    LIMIT 1
  ) ct ON true;
$$;
REVOKE EXECUTE ON FUNCTION public.my_practice_workplace_info(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.my_practice_workplace_info(uuid) TO authenticated,service_role;