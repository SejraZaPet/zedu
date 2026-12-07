export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      academy_certificates: {
        Row: {
          certificate_number: string
          enrollment_id: string
          id: string
          issued_at: string
          pdf_url: string | null
        }
        ComputedFields: never
        Insert: {
          certificate_number: string
          enrollment_id: string
          id?: string
          issued_at?: string
          pdf_url?: string | null
        }
        Update: {
          certificate_number?: string
          enrollment_id?: string
          id?: string
          issued_at?: string
          pdf_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academy_certificates_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: true
            referencedRelation: "academy_enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_courses: {
        Row: {
          accreditation_number: string | null
          audience: string
          category: string | null
          cover_image_url: string | null
          created_at: string
          creator_id: string | null
          description: string | null
          id: string
          is_accredited: boolean
          is_published: boolean
          issues_certificate: boolean
          platform_commission_percent: number | null
          price: number | null
          requires_evidence: boolean
          revenue_type: string | null
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accreditation_number?: string | null
          audience?: string
          category?: string | null
          cover_image_url?: string | null
          created_at?: string
          creator_id?: string | null
          description?: string | null
          id?: string
          is_accredited?: boolean
          is_published?: boolean
          issues_certificate?: boolean
          platform_commission_percent?: number | null
          price?: number | null
          requires_evidence?: boolean
          revenue_type?: string | null
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          accreditation_number?: string | null
          audience?: string
          category?: string | null
          cover_image_url?: string | null
          created_at?: string
          creator_id?: string | null
          description?: string | null
          id?: string
          is_accredited?: boolean
          is_published?: boolean
          issues_certificate?: boolean
          platform_commission_percent?: number | null
          price?: number | null
          requires_evidence?: boolean
          revenue_type?: string | null
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_courses_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_enrollments: {
        Row: {
          completed_at: string | null
          course_id: string
          enrolled_at: string
          id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          course_id: string
          enrolled_at?: string
          id?: string
          teacher_id: string
        }
        Update: {
          completed_at?: string | null
          course_id?: string
          enrolled_at?: string
          id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_enrollments_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_evidence_submissions: {
        Row: {
          created_at: string
          description: string
          enrollment_id: string
          file_url: string | null
          id: string
          reviewed_at: string | null
          reviewer_comment: string | null
          reviewer_id: string | null
          status: string
          submitted_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          enrollment_id: string
          file_url?: string | null
          id?: string
          reviewed_at?: string | null
          reviewer_comment?: string | null
          reviewer_id?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          enrollment_id?: string
          file_url?: string | null
          id?: string
          reviewed_at?: string | null
          reviewer_comment?: string | null
          reviewer_id?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_evidence_submissions_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "academy_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_evidence_submissions_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_module_completions: {
        Row: {
          completed_at: string
          enrollment_id: string
          id: string
          module_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          enrollment_id: string
          id?: string
          module_id: string
        }
        Update: {
          completed_at?: string
          enrollment_id?: string
          id?: string
          module_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_module_completions_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "academy_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_module_completions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "academy_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_modules: {
        Row: {
          content: string | null
          content_blocks: Json | null
          course_id: string
          created_at: string
          id: string
          sort_order: number
          title: string
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          content_blocks?: Json | null
          course_id: string
          created_at?: string
          id?: string
          sort_order?: number
          title: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          content?: string | null
          content_blocks?: Json | null
          course_id?: string
          created_at?: string
          id?: string
          sort_order?: number
          title?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academy_modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_pathway_certificates: {
        Row: {
          certificate_number: string
          id: string
          issued_at: string
          pathway_id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          certificate_number: string
          id?: string
          issued_at?: string
          pathway_id: string
          teacher_id: string
        }
        Update: {
          certificate_number?: string
          id?: string
          issued_at?: string
          pathway_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_pathway_certificates_pathway_id_fkey"
            columns: ["pathway_id"]
            isOneToOne: false
            referencedRelation: "academy_pathways"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_pathway_certificates_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_pathway_courses: {
        Row: {
          course_id: string
          created_at: string
          id: string
          pathway_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          pathway_id: string
          sort_order?: number
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          pathway_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "academy_pathway_courses_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_pathway_courses_pathway_id_fkey"
            columns: ["pathway_id"]
            isOneToOne: false
            referencedRelation: "academy_pathways"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_pathways: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_published: boolean
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      activity_templates: {
        Row: {
          activity_type: string
          created_at: string
          id: string
          name: string
          template_props: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          created_at?: string
          id?: string
          name: string
          template_props?: NonNullable<Json>
          user_id?: string
        }
        Update: {
          activity_type?: string
          created_at?: string
          id?: string
          name?: string
          template_props?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      articles: {
        Row: {
          category: string
          content: string
          created_at: string
          excerpt: string
          id: string
          published_date: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          content?: string
          created_at?: string
          excerpt?: string
          id?: string
          published_date?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          excerpt?: string
          id?: string
          published_date?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      assignment_attachments: {
        Row: {
          assignment_id: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          student_id: string
          uploaded_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          file_name: string
          file_path: string
          file_size?: number
          id?: string
          student_id: string
          uploaded_at?: string
        }
        Update: {
          assignment_id?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          student_id?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_attachments_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_attachments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_attempts: {
        Row: {
          answers: NonNullable<Json>
          assignment_id: string
          attempt_number: number
          created_at: string
          group_id: string | null
          id: string
          last_edited_at: string | null
          last_edited_by: string | null
          last_saved_at: string
          max_score: number | null
          progress: NonNullable<Json>
          score: number | null
          started_at: string
          status: string
          student_id: string
          submission_note: string | null
          submitted_at: string | null
          teacher_feedback_at: string | null
          teacher_feedback_by: string | null
          teacher_feedback_emoji: string | null
          teacher_feedback_text: string | null
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          assignment_id: string
          attempt_number?: number
          created_at?: string
          group_id?: string | null
          id?: string
          last_edited_at?: string | null
          last_edited_by?: string | null
          last_saved_at?: string
          max_score?: number | null
          progress?: NonNullable<Json>
          score?: number | null
          started_at?: string
          status?: string
          student_id: string
          submission_note?: string | null
          submitted_at?: string | null
          teacher_feedback_at?: string | null
          teacher_feedback_by?: string | null
          teacher_feedback_emoji?: string | null
          teacher_feedback_text?: string | null
        }
        Update: {
          answers?: NonNullable<Json>
          assignment_id?: string
          attempt_number?: number
          created_at?: string
          group_id?: string | null
          id?: string
          last_edited_at?: string | null
          last_edited_by?: string | null
          last_saved_at?: string
          max_score?: number | null
          progress?: NonNullable<Json>
          score?: number | null
          started_at?: string
          status?: string
          student_id?: string
          submission_note?: string | null
          submitted_at?: string | null
          teacher_feedback_at?: string | null
          teacher_feedback_by?: string | null
          teacher_feedback_emoji?: string | null
          teacher_feedback_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_attempts_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_attempts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "assignment_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_comments: {
        Row: {
          assignment_id: string
          author_id: string
          body: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          author_id?: string
          body: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          author_id?: string
          body?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_comments_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_group_members: {
        Row: {
          group_id: string
          id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          id?: string
          student_id: string
        }
        Update: {
          group_id?: string
          id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "assignment_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_groups: {
        Row: {
          assignment_id: string
          created_at: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          created_at?: string | null
          id?: string
          name: string
        }
        Update: {
          assignment_id?: string
          created_at?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      assignment_recipients: {
        Row: {
          added_at: string
          added_by: string
          assignment_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: string
          assignment_id: string
          student_id: string
        }
        Update: {
          added_at?: string
          added_by?: string
          assignment_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_recipients_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          activity_data: NonNullable<Json>
          class_id: string | null
          created_at: string
          deadline: string | null
          description: string
          exam_type: string | null
          group_id: string | null
          group_mode: string | null
          group_size: number | null
          id: string
          is_demo_seed: boolean
          is_portfolio_task: boolean
          lesson_id: string | null
          lesson_plan_id: string | null
          lesson_source: string | null
          lockdown_mode: boolean
          materials: NonNullable<Json>
          max_attempts: number
          randomize_choices: boolean
          randomize_order: boolean
          scheduled_publish_at: string | null
          settings: NonNullable<Json>
          status: string
          subject_id: string | null
          teacher_id: string
          title: string
          updated_at: string
          worksheet_id: string | null
        }
        ComputedFields: never
        Insert: {
          activity_data?: NonNullable<Json>
          class_id?: string | null
          created_at?: string
          deadline?: string | null
          description?: string
          exam_type?: string | null
          group_id?: string | null
          group_mode?: string | null
          group_size?: number | null
          id?: string
          is_demo_seed?: boolean
          is_portfolio_task?: boolean
          lesson_id?: string | null
          lesson_plan_id?: string | null
          lesson_source?: string | null
          lockdown_mode?: boolean
          materials?: NonNullable<Json>
          max_attempts?: number
          randomize_choices?: boolean
          randomize_order?: boolean
          scheduled_publish_at?: string | null
          settings?: NonNullable<Json>
          status?: string
          subject_id?: string | null
          teacher_id: string
          title?: string
          updated_at?: string
          worksheet_id?: string | null
        }
        Update: {
          activity_data?: NonNullable<Json>
          class_id?: string | null
          created_at?: string
          deadline?: string | null
          description?: string
          exam_type?: string | null
          group_id?: string | null
          group_mode?: string | null
          group_size?: number | null
          id?: string
          is_demo_seed?: boolean
          is_portfolio_task?: boolean
          lesson_id?: string | null
          lesson_plan_id?: string | null
          lesson_source?: string | null
          lockdown_mode?: boolean
          materials?: NonNullable<Json>
          max_attempts?: number
          randomize_choices?: boolean
          randomize_order?: boolean
          scheduled_publish_at?: string | null
          settings?: NonNullable<Json>
          status?: string
          subject_id?: string | null
          teacher_id?: string
          title?: string
          updated_at?: string
          worksheet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "subject_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_lesson_plan_id_fkey"
            columns: ["lesson_plan_id"]
            isOneToOne: false
            referencedRelation: "lesson_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_worksheet_id_fkey"
            columns: ["worksheet_id"]
            isOneToOne: false
            referencedRelation: "worksheets"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      avatar_item_base_variants: {
        Row: {
          avatar_item_id: string
          base_id: string
          created_at: string
          id: string
          image_url: string | null
          image_url_back: string | null
          layer_offset_x: number
          layer_offset_y: number
          layer_scale: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_item_id: string
          base_id: string
          created_at?: string
          id?: string
          image_url?: string | null
          image_url_back?: string | null
          layer_offset_x?: number
          layer_offset_y?: number
          layer_scale?: number
          updated_at?: string
        }
        Update: {
          avatar_item_id?: string
          base_id?: string
          created_at?: string
          id?: string
          image_url?: string | null
          image_url_back?: string | null
          layer_offset_x?: number
          layer_offset_y?: number
          layer_scale?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "avatar_item_base_variants_avatar_item_id_fkey"
            columns: ["avatar_item_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_item_base_variants_base_id_fkey"
            columns: ["base_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
        ]
      }
      avatar_items: {
        Row: {
          category: string
          color_value: string | null
          created_at: string
          icon_name: string | null
          id: string
          image_url: string | null
          image_url_back: string | null
          is_active: boolean
          is_default: boolean
          is_neutral_color: boolean
          layer_offset_x: number
          layer_offset_y: number
          layer_scale: number
          layer_slot: string | null
          name: string
          rarity: string
          recommended_for_role: string
          slug: string
          sort_order: number
          thumbnail_url: string | null
          unlock_type: string
          unlock_value: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          color_value?: string | null
          created_at?: string
          icon_name?: string | null
          id?: string
          image_url?: string | null
          image_url_back?: string | null
          is_active?: boolean
          is_default?: boolean
          is_neutral_color?: boolean
          layer_offset_x?: number
          layer_offset_y?: number
          layer_scale?: number
          layer_slot?: string | null
          name: string
          rarity?: string
          recommended_for_role?: string
          slug: string
          sort_order?: number
          thumbnail_url?: string | null
          unlock_type?: string
          unlock_value?: string | null
          updated_at?: string
        }
        Update: {
          category?: string
          color_value?: string | null
          created_at?: string
          icon_name?: string | null
          id?: string
          image_url?: string | null
          image_url_back?: string | null
          is_active?: boolean
          is_default?: boolean
          is_neutral_color?: boolean
          layer_offset_x?: number
          layer_offset_y?: number
          layer_scale?: number
          layer_slot?: string | null
          name?: string
          rarity?: string
          recommended_for_role?: string
          slug?: string
          sort_order?: number
          thumbnail_url?: string | null
          unlock_type?: string
          unlock_value?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      avatar_profiles: {
        Row: {
          active_title: string | null
          background_color: string | null
          background_id: string | null
          badge_id: string | null
          base_color: string | null
          base_id: string | null
          clothing_bag_color: string | null
          clothing_bag_id: string | null
          clothing_bottom_color: string | null
          clothing_bottom_id: string | null
          clothing_face_color: string | null
          clothing_face_id: string | null
          clothing_full_color: string | null
          clothing_full_id: string | null
          clothing_hands_color: string | null
          clothing_hands_id: string | null
          clothing_head_color: string | null
          clothing_head_id: string | null
          clothing_neck_color: string | null
          clothing_neck_id: string | null
          clothing_shoes_color: string | null
          clothing_shoes_id: string | null
          clothing_top_color: string | null
          clothing_top_id: string | null
          created_at: string
          effect_id: string | null
          eyebrow_id: string | null
          eyes_id: string | null
          face_accessory_color: string | null
          face_accessory_id: string | null
          frame_id: string | null
          hair_accessory_color: string | null
          hair_accessory_id: string | null
          hair_color_id: string | null
          hairstyle_color: string | null
          hairstyle_id: string | null
          head_accessory_color: string | null
          head_accessory_id: string | null
          mouth_id: string | null
          outfit_color: string | null
          outfit_id: string | null
          reduce_motion: boolean
          skin_tone_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_title?: string | null
          background_color?: string | null
          background_id?: string | null
          badge_id?: string | null
          base_color?: string | null
          base_id?: string | null
          clothing_bag_color?: string | null
          clothing_bag_id?: string | null
          clothing_bottom_color?: string | null
          clothing_bottom_id?: string | null
          clothing_face_color?: string | null
          clothing_face_id?: string | null
          clothing_full_color?: string | null
          clothing_full_id?: string | null
          clothing_hands_color?: string | null
          clothing_hands_id?: string | null
          clothing_head_color?: string | null
          clothing_head_id?: string | null
          clothing_neck_color?: string | null
          clothing_neck_id?: string | null
          clothing_shoes_color?: string | null
          clothing_shoes_id?: string | null
          clothing_top_color?: string | null
          clothing_top_id?: string | null
          created_at?: string
          effect_id?: string | null
          eyebrow_id?: string | null
          eyes_id?: string | null
          face_accessory_color?: string | null
          face_accessory_id?: string | null
          frame_id?: string | null
          hair_accessory_color?: string | null
          hair_accessory_id?: string | null
          hair_color_id?: string | null
          hairstyle_color?: string | null
          hairstyle_id?: string | null
          head_accessory_color?: string | null
          head_accessory_id?: string | null
          mouth_id?: string | null
          outfit_color?: string | null
          outfit_id?: string | null
          reduce_motion?: boolean
          skin_tone_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active_title?: string | null
          background_color?: string | null
          background_id?: string | null
          badge_id?: string | null
          base_color?: string | null
          base_id?: string | null
          clothing_bag_color?: string | null
          clothing_bag_id?: string | null
          clothing_bottom_color?: string | null
          clothing_bottom_id?: string | null
          clothing_face_color?: string | null
          clothing_face_id?: string | null
          clothing_full_color?: string | null
          clothing_full_id?: string | null
          clothing_hands_color?: string | null
          clothing_hands_id?: string | null
          clothing_head_color?: string | null
          clothing_head_id?: string | null
          clothing_neck_color?: string | null
          clothing_neck_id?: string | null
          clothing_shoes_color?: string | null
          clothing_shoes_id?: string | null
          clothing_top_color?: string | null
          clothing_top_id?: string | null
          created_at?: string
          effect_id?: string | null
          eyebrow_id?: string | null
          eyes_id?: string | null
          face_accessory_color?: string | null
          face_accessory_id?: string | null
          frame_id?: string | null
          hair_accessory_color?: string | null
          hair_accessory_id?: string | null
          hair_color_id?: string | null
          hairstyle_color?: string | null
          hairstyle_id?: string | null
          head_accessory_color?: string | null
          head_accessory_id?: string | null
          mouth_id?: string | null
          outfit_color?: string | null
          outfit_id?: string | null
          reduce_motion?: boolean
          skin_tone_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avatar_profiles_background_id_fkey"
            columns: ["background_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_base_id_fkey"
            columns: ["base_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_clothing_bag_id_fkey"
            columns: ["clothing_bag_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_clothing_bottom_id_fkey"
            columns: ["clothing_bottom_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_clothing_face_id_fkey"
            columns: ["clothing_face_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_clothing_full_id_fkey"
            columns: ["clothing_full_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_clothing_hands_id_fkey"
            columns: ["clothing_hands_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_clothing_head_id_fkey"
            columns: ["clothing_head_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_clothing_neck_id_fkey"
            columns: ["clothing_neck_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_clothing_shoes_id_fkey"
            columns: ["clothing_shoes_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_clothing_top_id_fkey"
            columns: ["clothing_top_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_effect_id_fkey"
            columns: ["effect_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_eyebrow_id_fkey"
            columns: ["eyebrow_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_eyes_id_fkey"
            columns: ["eyes_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_face_accessory_id_fkey"
            columns: ["face_accessory_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_frame_id_fkey"
            columns: ["frame_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_hair_accessory_id_fkey"
            columns: ["hair_accessory_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_hair_color_id_fkey"
            columns: ["hair_color_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_hairstyle_id_fkey"
            columns: ["hairstyle_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_head_accessory_id_fkey"
            columns: ["head_accessory_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_mouth_id_fkey"
            columns: ["mouth_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_outfit_id_fkey"
            columns: ["outfit_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_skin_tone_id_fkey"
            columns: ["skin_tone_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      banners: {
        Row: {
          alt_text: string
          created_at: string
          created_by: string
          display_seconds: number
          ends_at: string | null
          hidden_by_admin: boolean
          id: string
          image_path: string | null
          is_active: boolean
          link_url: string | null
          media_type: string
          poster_path: string | null
          school_id: string | null
          scope: string
          sort_order: number
          starts_at: string | null
          target_leadership: boolean
          target_students: boolean
          target_teachers: boolean
          updated_at: string
          video_path: string | null
        }
        ComputedFields: never
        Insert: {
          alt_text: string
          created_at?: string
          created_by?: string
          display_seconds?: number
          ends_at?: string | null
          hidden_by_admin?: boolean
          id?: string
          image_path?: string | null
          is_active?: boolean
          link_url?: string | null
          media_type: string
          poster_path?: string | null
          school_id?: string | null
          scope: string
          sort_order?: number
          starts_at?: string | null
          target_leadership?: boolean
          target_students?: boolean
          target_teachers?: boolean
          updated_at?: string
          video_path?: string | null
        }
        Update: {
          alt_text?: string
          created_at?: string
          created_by?: string
          display_seconds?: number
          ends_at?: string | null
          hidden_by_admin?: boolean
          id?: string
          image_path?: string | null
          is_active?: boolean
          link_url?: string | null
          media_type?: string
          poster_path?: string | null
          school_id?: string | null
          scope?: string
          sort_order?: number
          starts_at?: string | null
          target_leadership?: boolean
          target_students?: boolean
          target_teachers?: boolean
          updated_at?: string
          video_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "banners_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "banners_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      behavior_points: {
        Row: {
          category: string
          class_id: string | null
          created_at: string
          group_id: string | null
          id: string
          note: string | null
          student_id: string
          subject_id: string | null
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          class_id?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          note?: string | null
          student_id: string
          subject_id?: string | null
          teacher_id: string
        }
        Update: {
          category?: string
          class_id?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          note?: string | null
          student_id?: string
          subject_id?: string | null
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "behavior_points_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavior_points_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "subject_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavior_points_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavior_points_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavior_points_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      class_leaderboard_baselines: {
        Row: {
          baseline_xp: number
          class_id: string
          created_at: string
          id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          baseline_xp?: number
          class_id: string
          created_at?: string
          id?: string
          student_id: string
        }
        Update: {
          baseline_xp?: number
          class_id?: string
          created_at?: string
          id?: string
          student_id?: string
        }
        Relationships: []
      }
      class_members: {
        Row: {
          class_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_members_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      class_practice_fields: {
        Row: {
          class_id: string
          field_key: string
          school_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          class_id: string
          field_key: string
          school_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          class_id?: string
          field_key?: string
          school_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "class_practice_fields_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_practice_fields_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_practice_fields_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_practice_fields_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      class_practice_periods: {
        Row: {
          class_id: string
          created_at: string
          created_by: string | null
          default_end_time: string | null
          default_start_time: string | null
          id: string
          note: string | null
          school_id: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          created_by?: string | null
          default_end_time?: string | null
          default_start_time?: string | null
          id?: string
          note?: string | null
          school_id: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          class_id?: string
          created_at?: string
          created_by?: string | null
          default_end_time?: string | null
          default_start_time?: string | null
          id?: string
          note?: string | null
          school_id?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "class_practice_periods_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_practice_periods_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_practice_periods_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_practice_periods_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      class_schedule_slots: {
        Row: {
          abbreviation: string | null
          bell_period_id: string | null
          class_id: string | null
          color: string | null
          created_at: string
          created_by: string | null
          day_of_week: number
          end_time: string
          group_id: string | null
          id: string
          room: string | null
          room_resource_id: string | null
          start_time: string
          subject_id: string | null
          subject_label: string | null
          textbook_id: string | null
          textbook_type: string | null
          updated_at: string
          valid_from: string | null
          valid_to: string | null
          week_parity: string
        }
        ComputedFields: never
        Insert: {
          abbreviation?: string | null
          bell_period_id?: string | null
          class_id?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          day_of_week: number
          end_time: string
          group_id?: string | null
          id?: string
          room?: string | null
          room_resource_id?: string | null
          start_time: string
          subject_id?: string | null
          subject_label?: string | null
          textbook_id?: string | null
          textbook_type?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_to?: string | null
          week_parity?: string
        }
        Update: {
          abbreviation?: string | null
          bell_period_id?: string | null
          class_id?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          day_of_week?: number
          end_time?: string
          group_id?: string | null
          id?: string
          room?: string | null
          room_resource_id?: string | null
          start_time?: string
          subject_id?: string | null
          subject_label?: string | null
          textbook_id?: string | null
          textbook_type?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_to?: string | null
          week_parity?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_schedule_slots_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_schedule_slots_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "subject_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_schedule_slots_room_resource_id_fkey"
            columns: ["room_resource_id"]
            isOneToOne: false
            referencedRelation: "school_resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_schedule_slots_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      class_stories: {
        Row: {
          class_id: string
          created_at: string
          id: string
          image_url: string | null
          teacher_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          image_url?: string | null
          teacher_id: string
          text?: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          image_url?: string | null
          teacher_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_stories_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_subject_textbooks: {
        Row: {
          class_subject_id: string
          created_at: string
          id: string
          is_primary: boolean
          textbook_id: string
          textbook_type: string
        }
        ComputedFields: never
        Insert: {
          class_subject_id: string
          created_at?: string
          id?: string
          is_primary?: boolean
          textbook_id: string
          textbook_type?: string
        }
        Update: {
          class_subject_id?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          textbook_id?: string
          textbook_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_subject_textbooks_class_subject_id_fkey"
            columns: ["class_subject_id"]
            isOneToOne: false
            referencedRelation: "class_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      class_subjects: {
        Row: {
          archived: boolean
          class_id: string
          created_at: string
          id: string
          school_year: string
          subject_id: string
          textbook_id: string | null
          textbook_type: string | null
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          class_id: string
          created_at?: string
          id?: string
          school_year?: string
          subject_id: string
          textbook_id?: string | null
          textbook_type?: string | null
        }
        Update: {
          archived?: boolean
          class_id?: string
          created_at?: string
          id?: string
          school_year?: string
          subject_id?: string
          textbook_id?: string | null
          textbook_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "class_subjects_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_subjects_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      class_teachers: {
        Row: {
          class_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          class_id?: string
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_teachers_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_textbooks: {
        Row: {
          added_at: string
          added_by: string | null
          class_id: string
          id: string
          textbook_id: string
          textbook_type: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: string | null
          class_id: string
          id?: string
          textbook_id: string
          textbook_type: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          class_id?: string
          id?: string
          textbook_id?: string
          textbook_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_textbooks_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          access_code: string | null
          access_code_active: boolean
          archived: boolean
          created_at: string
          created_by: string | null
          description: string
          field_of_study: string
          id: string
          is_demo_seed: boolean
          leaderboard_anonymous: boolean
          leaderboard_enabled: boolean
          leaderboard_reset_at: string | null
          leaderboard_reset_period: string
          league_enabled: boolean
          name: string
          school: string
          school_id: string | null
          teacher_join_code: string | null
          teacher_join_code_active: boolean
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          access_code?: string | null
          access_code_active?: boolean
          archived?: boolean
          created_at?: string
          created_by?: string | null
          description?: string
          field_of_study?: string
          id?: string
          is_demo_seed?: boolean
          leaderboard_anonymous?: boolean
          leaderboard_enabled?: boolean
          leaderboard_reset_at?: string | null
          leaderboard_reset_period?: string
          league_enabled?: boolean
          name: string
          school?: string
          school_id?: string | null
          teacher_join_code?: string | null
          teacher_join_code_active?: boolean
          updated_at?: string
          year?: number | null
        }
        Update: {
          access_code?: string | null
          access_code_active?: boolean
          archived?: boolean
          created_at?: string
          created_by?: string | null
          description?: string
          field_of_study?: string
          id?: string
          is_demo_seed?: boolean
          leaderboard_anonymous?: boolean
          leaderboard_enabled?: boolean
          leaderboard_reset_at?: string | null
          leaderboard_reset_period?: string
          league_enabled?: boolean
          name?: string
          school?: string
          school_id?: string | null
          teacher_join_code?: string | null
          teacher_join_code_active?: boolean
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "classes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      content_reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          lesson_plan_id: string | null
          rating: number
          reviewer_id: string
          textbook_id: string | null
          updated_at: string
          worksheet_id: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          lesson_plan_id?: string | null
          rating: number
          reviewer_id: string
          textbook_id?: string | null
          updated_at?: string
          worksheet_id?: string | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          lesson_plan_id?: string | null
          rating?: number
          reviewer_id?: string
          textbook_id?: string | null
          updated_at?: string
          worksheet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_reviews_lesson_plan_id_fkey"
            columns: ["lesson_plan_id"]
            isOneToOne: false
            referencedRelation: "lesson_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_reviews_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_reviews_textbook_id_fkey"
            columns: ["textbook_id"]
            isOneToOne: false
            referencedRelation: "teacher_textbooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_reviews_textbook_id_fkey"
            columns: ["textbook_id"]
            isOneToOne: false
            referencedRelation: "textbook_marketplace_stats"
            referencedColumns: ["textbook_id"]
          },
          {
            foreignKeyName: "content_reviews_worksheet_id_fkey"
            columns: ["worksheet_id"]
            isOneToOne: false
            referencedRelation: "worksheets"
            referencedColumns: ["id"]
          },
        ]
      }
      content_shares: {
        Row: {
          created_at: string
          id: string
          includes_presentations: boolean
          includes_worksheets: boolean
          lesson_plan_id: string | null
          shared_by: string
          shared_with: string | null
          status: string
          textbook_id: string | null
          worksheet_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          includes_presentations?: boolean
          includes_worksheets?: boolean
          lesson_plan_id?: string | null
          shared_by: string
          shared_with?: string | null
          status?: string
          textbook_id?: string | null
          worksheet_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          includes_presentations?: boolean
          includes_worksheets?: boolean
          lesson_plan_id?: string | null
          shared_by?: string
          shared_with?: string | null
          status?: string
          textbook_id?: string | null
          worksheet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_shares_lesson_plan_id_fkey"
            columns: ["lesson_plan_id"]
            isOneToOne: false
            referencedRelation: "lesson_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_shares_shared_by_fkey"
            columns: ["shared_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_shares_shared_with_fkey"
            columns: ["shared_with"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_shares_textbook_id_fkey"
            columns: ["textbook_id"]
            isOneToOne: false
            referencedRelation: "teacher_textbooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_shares_textbook_id_fkey"
            columns: ["textbook_id"]
            isOneToOne: false
            referencedRelation: "textbook_marketplace_stats"
            referencedColumns: ["textbook_id"]
          },
          {
            foreignKeyName: "content_shares_worksheet_id_fkey"
            columns: ["worksheet_id"]
            isOneToOne: false
            referencedRelation: "worksheets"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_participants: {
        Row: {
          conversation_id: string
          joined_at: string
          last_read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          joined_at?: string
          last_read_at?: string | null
          user_id: string
        }
        Update: {
          conversation_id?: string
          joined_at?: string
          last_read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          created_by: string
          id: string
          title: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          title?: string | null
          type: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          title?: string | null
          type?: string
        }
        Relationships: []
      }
      creator_earnings: {
        Row: {
          amount: number
          calculated_at: string
          creator_id: string
          id: string
          paid_out: boolean
          paid_out_at: string | null
          payout_recipient_id: string | null
          payout_recipient_type: string | null
          period_month: string
          source_type: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          calculated_at?: string
          creator_id: string
          id?: string
          paid_out?: boolean
          paid_out_at?: string | null
          payout_recipient_id?: string | null
          payout_recipient_type?: string | null
          period_month: string
          source_type: string
        }
        Update: {
          amount?: number
          calculated_at?: string
          creator_id?: string
          id?: string
          paid_out?: boolean
          paid_out_at?: string | null
          payout_recipient_id?: string | null
          payout_recipient_type?: string | null
          period_month?: string
          source_type?: string
        }
        Relationships: []
      }
      creator_follows: {
        Row: {
          created_at: string
          creator_id: string
          follower_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          follower_id: string
          id?: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          follower_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_follows_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_contacts: {
        Row: {
          contact_category: string
          created_at: string
          email: string | null
          id: string
          is_primary: boolean
          marketing_consent: boolean
          name: string
          notes: string | null
          organization_id: string
          phone: string | null
          position: string | null
          unsubscribed_at: string | null
        }
        ComputedFields: never
        Insert: {
          contact_category?: string
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          marketing_consent?: boolean
          name: string
          notes?: string | null
          organization_id: string
          phone?: string | null
          position?: string | null
          unsubscribed_at?: string | null
        }
        Update: {
          contact_category?: string
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          marketing_consent?: boolean
          name?: string
          notes?: string | null
          organization_id?: string
          phone?: string | null
          position?: string | null
          unsubscribed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_contacts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "crm_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_interactions: {
        Row: {
          contact_id: string | null
          created_at: string
          created_by: string | null
          id: string
          next_step: string | null
          next_step_date: string | null
          occurred_at: string
          organization_id: string | null
          related_user_id: string | null
          summary: string
          type: string
        }
        ComputedFields: never
        Insert: {
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          next_step?: string | null
          next_step_date?: string | null
          occurred_at?: string
          organization_id?: string | null
          related_user_id?: string | null
          summary: string
          type?: string
        }
        Update: {
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          next_step?: string | null
          next_step_date?: string | null
          occurred_at?: string
          organization_id?: string | null
          related_user_id?: string | null
          summary?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_interactions_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_interactions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_interactions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "crm_organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_interactions_related_user_id_fkey"
            columns: ["related_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_organization_tags: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          tag_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_organization_tags_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "crm_organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_organization_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "crm_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_organizations: {
        Row: {
          address: string | null
          created_at: string
          created_by: string | null
          ico: string | null
          id: string
          linked_school_id: string | null
          name: string
          notes: string | null
          region: string | null
          source: string | null
          status: string
          type: string
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          ico?: string | null
          id?: string
          linked_school_id?: string | null
          name: string
          notes?: string | null
          region?: string | null
          source?: string | null
          status?: string
          type?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          ico?: string | null
          id?: string
          linked_school_id?: string | null
          name?: string
          notes?: string | null
          region?: string | null
          source?: string | null
          status?: string
          type?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_organizations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_organizations_linked_school_id_fkey"
            columns: ["linked_school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_organizations_linked_school_id_fkey"
            columns: ["linked_school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_tags: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      curriculum_topics: {
        Row: {
          ai_generated: boolean
          ai_modified_at: string | null
          created_at: string
          curriculum_plan_id: string
          id: string
          rocnik: number | null
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean
          ai_modified_at?: string | null
          created_at?: string
          curriculum_plan_id: string
          id?: string
          rocnik?: number | null
          sort_order?: number
          title: string
        }
        Update: {
          ai_generated?: boolean
          ai_modified_at?: string | null
          created_at?: string
          curriculum_plan_id?: string
          id?: string
          rocnik?: number | null
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_topics_curriculum_plan_id_fkey"
            columns: ["curriculum_plan_id"]
            isOneToOne: false
            referencedRelation: "teacher_curriculum_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_ai_usage: {
        Row: {
          created_at: string
          function_name: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          function_name: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          function_name?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      demo_cleanup_log: {
        Row: {
          details: NonNullable<Json>
          id: string
          pairs_deleted: number
          run_at: string
        }
        ComputedFields: never
        Insert: {
          details?: NonNullable<Json>
          id?: string
          pairs_deleted?: number
          run_at?: string
        }
        Update: {
          details?: NonNullable<Json>
          id?: string
          pairs_deleted?: number
          run_at?: string
        }
        Relationships: []
      }
      demo_config: {
        Row: {
          ai_daily_global: number
          ai_per_account: number
          cleanup_batch: number
          id: boolean
          inactive_days: number
          reminder_max_per_run: number
          upload_max_bytes: number
          upload_max_files: number
        }
        ComputedFields: never
        Insert: {
          ai_daily_global?: number
          ai_per_account?: number
          cleanup_batch?: number
          id?: boolean
          inactive_days?: number
          reminder_max_per_run?: number
          upload_max_bytes?: number
          upload_max_files?: number
        }
        Update: {
          ai_daily_global?: number
          ai_per_account?: number
          cleanup_batch?: number
          id?: boolean
          inactive_days?: number
          reminder_max_per_run?: number
          upload_max_bytes?: number
          upload_max_files?: number
        }
        Relationships: []
      }
      demo_contacts: {
        Row: {
          consent_at: string
          consent_text_hash: string
          consent_version: string
          created_at: string
          email: string
          final_email_claimed_at: string | null
          pair_id: string
          reminder_0d_sent_at: string | null
          reminder_1d_sent_at: string | null
          reminder_3d_sent_at: string | null
          reminder_deadline_at: string | null
          transfer_token_hash: string | null
          unsubscribe_token_hashes: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consent_at?: string
          consent_text_hash: string
          consent_version: string
          created_at?: string
          email: string
          final_email_claimed_at?: string | null
          pair_id: string
          reminder_0d_sent_at?: string | null
          reminder_1d_sent_at?: string | null
          reminder_3d_sent_at?: string | null
          reminder_deadline_at?: string | null
          transfer_token_hash?: string | null
          unsubscribe_token_hashes?: string[]
          updated_at?: string
        }
        Update: {
          consent_at?: string
          consent_text_hash?: string
          consent_version?: string
          created_at?: string
          email?: string
          final_email_claimed_at?: string | null
          pair_id?: string
          reminder_0d_sent_at?: string | null
          reminder_1d_sent_at?: string | null
          reminder_3d_sent_at?: string | null
          reminder_deadline_at?: string | null
          transfer_token_hash?: string | null
          unsubscribe_token_hashes?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_contacts_pair_id_fkey"
            columns: ["pair_id"]
            isOneToOne: true
            referencedRelation: "demo_pairs"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_event_config: {
        Row: {
          active_from: string
          active_until: string
          ai_daily_global: number
          ai_per_account: number
          create_global_day: number
          create_per_ip_hour: number
          live_players_max: number
          materials_max: number
          tag: string
          upload_max_bytes: number
          upload_max_files: number
        }
        ComputedFields: never
        Insert: {
          active_from: string
          active_until: string
          ai_daily_global: number
          ai_per_account: number
          create_global_day: number
          create_per_ip_hour: number
          live_players_max: number
          materials_max: number
          tag: string
          upload_max_bytes: number
          upload_max_files: number
        }
        Update: {
          active_from?: string
          active_until?: string
          ai_daily_global?: number
          ai_per_account?: number
          create_global_day?: number
          create_per_ip_hour?: number
          live_players_max?: number
          materials_max?: number
          tag?: string
          upload_max_bytes?: number
          upload_max_files?: number
        }
        Relationships: []
      }
      demo_game_sources: {
        Row: {
          activity_data: NonNullable<Json>
          background_url: string | null
          created_at: string
          default_game_mode: string
          default_team_count: number
          default_team_mode: string
          description: string | null
          id: string
          purpose: string | null
          seed_key: string
          subject: string | null
          team_scoring: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_data: NonNullable<Json>
          background_url?: string | null
          created_at?: string
          default_game_mode?: string
          default_team_count?: number
          default_team_mode?: string
          description?: string | null
          id?: string
          purpose?: string | null
          seed_key: string
          subject?: string | null
          team_scoring?: string
          title: string
          updated_at?: string
        }
        Update: {
          activity_data?: NonNullable<Json>
          background_url?: string | null
          created_at?: string
          default_game_mode?: string
          default_team_count?: number
          default_team_mode?: string
          description?: string | null
          id?: string
          purpose?: string | null
          seed_key?: string
          subject?: string | null
          team_scoring?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      demo_pairs: {
        Row: {
          created_at: string
          event_tag: string | null
          extended_at: string | null
          extension_until: string | null
          group_id: string | null
          id: string
          ip_hash: string
          last_active_at: string
          return_code: string
          student_user_id: string
          teacher_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_tag?: string | null
          extended_at?: string | null
          extension_until?: string | null
          group_id?: string | null
          id?: string
          ip_hash: string
          last_active_at?: string
          return_code: string
          student_user_id: string
          teacher_user_id: string
        }
        Update: {
          created_at?: string
          event_tag?: string | null
          extended_at?: string | null
          extension_until?: string | null
          group_id?: string | null
          id?: string
          ip_hash?: string
          last_active_at?: string
          return_code?: string
          student_user_id?: string
          teacher_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_pairs_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_rate_events: {
        Row: {
          created_at: string
          id: number
          ip_hash: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          ip_hash: string
          kind: string
        }
        Update: {
          created_at?: string
          id?: number
          ip_hash?: string
          kind?: string
        }
        Relationships: []
      }
      demo_seed_snapshot: {
        Row: {
          data: NonNullable<Json>
          row_id: string
          table_name: string
          taken_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          row_id: string
          table_name: string
          taken_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          row_id?: string
          table_name?: string
          taken_at?: string
        }
        Relationships: []
      }
      demo_shared_users: {
        Row: {
          created_at: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          kind?: string
          user_id: string
        }
        Update: {
          created_at?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      email_log: {
        Row: {
          body_text: string | null
          created_at: string
          email_type: string
          error_message: string | null
          from_address: string | null
          html: string | null
          id: string
          metadata: NonNullable<Json>
          provider_message_id: string | null
          recipient: string
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body_text?: string | null
          created_at?: string
          email_type?: string
          error_message?: string | null
          from_address?: string | null
          html?: string | null
          id?: string
          metadata?: NonNullable<Json>
          provider_message_id?: string | null
          recipient: string
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          body_text?: string | null
          created_at?: string
          email_type?: string
          error_message?: string | null
          from_address?: string | null
          html?: string | null
          id?: string
          metadata?: NonNullable<Json>
          provider_message_id?: string | null
          recipient?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_send_rate: {
        Row: {
          id: number
          next_slot: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          next_slot?: string
        }
        Update: {
          id?: number
          next_slot?: string
        }
        Relationships: []
      }
      export_jobs: {
        Row: {
          attempt: number
          completed_at: string | null
          created_at: string
          error_message: string | null
          format: string
          id: string
          lesson_plan_id: string | null
          max_attempts: number
          options: NonNullable<Json>
          output_url: string | null
          started_at: string | null
          status: string
          teacher_id: string
          worker_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempt?: number
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          format?: string
          id?: string
          lesson_plan_id?: string | null
          max_attempts?: number
          options?: NonNullable<Json>
          output_url?: string | null
          started_at?: string | null
          status?: string
          teacher_id: string
          worker_id?: string | null
        }
        Update: {
          attempt?: number
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          format?: string
          id?: string
          lesson_plan_id?: string | null
          max_attempts?: number
          options?: NonNullable<Json>
          output_url?: string | null
          started_at?: string | null
          status?: string
          teacher_id?: string
          worker_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "export_jobs_lesson_plan_id_fkey"
            columns: ["lesson_plan_id"]
            isOneToOne: false
            referencedRelation: "lesson_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_reports: {
        Row: {
          created_at: string
          id: string
          message: string
          page_context: string | null
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          page_context?: string | null
          status?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          page_context?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      game_backgrounds: {
        Row: {
          category: string
          created_at: string
          field_key: string | null
          id: string
          image_url: string
          is_active: boolean
          name: string
          season_key: string | null
          subject_key: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          field_key?: string | null
          id?: string
          image_url: string
          is_active?: boolean
          name: string
          season_key?: string | null
          subject_key?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          field_key?: string | null
          id?: string
          image_url?: string
          is_active?: boolean
          name?: string
          season_key?: string | null
          subject_key?: string | null
        }
        Relationships: []
      }
      game_players: {
        Row: {
          created_at: string
          hand_raised: boolean
          hand_raised_at: string | null
          id: string
          join_token: string | null
          nickname: string
          session_id: string
          student_index: number | null
          token_expires_at: string | null
          total_score: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hand_raised?: boolean
          hand_raised_at?: string | null
          id?: string
          join_token?: string | null
          nickname: string
          session_id: string
          student_index?: number | null
          token_expires_at?: string | null
          total_score?: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          hand_raised?: boolean
          hand_raised_at?: string | null
          id?: string
          join_token?: string | null
          nickname?: string
          session_id?: string
          student_index?: number | null
          token_expires_at?: string | null
          total_score?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_players_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_players_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions_player_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_players_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_question_votes: {
        Row: {
          created_at: string
          id: string
          player_id: string
          question_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          player_id: string
          question_id: string
        }
        Update: {
          created_at?: string
          id?: string
          player_id?: string
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_question_votes_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "game_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_question_votes_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "game_players_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_question_votes_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "game_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      game_questions: {
        Row: {
          answered: boolean
          created_at: string
          id: string
          player_id: string
          session_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          answered?: boolean
          created_at?: string
          id?: string
          player_id: string
          session_id: string
          text: string
        }
        Update: {
          answered?: boolean
          created_at?: string
          id?: string
          player_id?: string
          session_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_questions_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "game_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_questions_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "game_players_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_questions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_questions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions_player_view"
            referencedColumns: ["id"]
          },
        ]
      }
      game_responses: {
        Row: {
          answer: NonNullable<Json>
          created_at: string
          id: string
          is_correct: boolean
          player_id: string
          question_index: number
          response_time_ms: number
          score: number
          session_id: string
        }
        ComputedFields: never
        Insert: {
          answer?: NonNullable<Json>
          created_at?: string
          id?: string
          is_correct?: boolean
          player_id: string
          question_index?: number
          response_time_ms?: number
          score?: number
          session_id: string
        }
        Update: {
          answer?: NonNullable<Json>
          created_at?: string
          id?: string
          is_correct?: boolean
          player_id?: string
          question_index?: number
          response_time_ms?: number
          score?: number
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_responses_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "game_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_responses_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "game_players_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_responses_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_responses_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions_player_view"
            referencedColumns: ["id"]
          },
        ]
      }
      game_sessions: {
        Row: {
          activity_data: NonNullable<Json>
          created_at: string
          current_question_index: number
          game_code: string
          id: string
          question_started_at: string | null
          settings: NonNullable<Json>
          status: string
          teacher_id: string
          teams: NonNullable<Json>
          title: string
          updated_at: string
          whiteboard_data: NonNullable<Json>
          zoom_state: Json | null
        }
        ComputedFields: never
        Insert: {
          activity_data?: NonNullable<Json>
          created_at?: string
          current_question_index?: number
          game_code: string
          id?: string
          question_started_at?: string | null
          settings?: NonNullable<Json>
          status?: string
          teacher_id: string
          teams?: NonNullable<Json>
          title?: string
          updated_at?: string
          whiteboard_data?: NonNullable<Json>
          zoom_state?: Json | null
        }
        Update: {
          activity_data?: NonNullable<Json>
          created_at?: string
          current_question_index?: number
          game_code?: string
          id?: string
          question_started_at?: string | null
          settings?: NonNullable<Json>
          status?: string
          teacher_id?: string
          teams?: NonNullable<Json>
          title?: string
          updated_at?: string
          whiteboard_data?: NonNullable<Json>
          zoom_state?: Json | null
        }
        Relationships: []
      }
      grading_rubrics: {
        Row: {
          created_at: string
          id: string
          teacher_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          teacher_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          teacher_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "grading_rubrics_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      help_articles: {
        Row: {
          audience: string
          category: string
          content: string
          cover_image_url: string | null
          created_at: string
          id: string
          is_published: boolean
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          category?: string
          content?: string
          cover_image_url?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          audience?: string
          category?: string
          content?: string
          cover_image_url?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      help_guides: {
        Row: {
          blocks: NonNullable<Json>
          category: string
          created_at: string
          description: string
          id: string
          role: string
          sort_order: number
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocks?: NonNullable<Json>
          category?: string
          created_at?: string
          description?: string
          id?: string
          role?: string
          sort_order?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          blocks?: NonNullable<Json>
          category?: string
          created_at?: string
          description?: string
          id?: string
          role?: string
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      landing_sections: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          order_index: number
          props: NonNullable<Json>
          section_type: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          order_index: number
          props?: NonNullable<Json>
          section_type: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          order_index?: number
          props?: NonNullable<Json>
          section_type?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      league_memberships: {
        Row: {
          tier: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          tier?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          tier?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      league_opt_outs: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      league_weeks: {
        Row: {
          created_at: string
          grade: number
          group_no: number
          group_size: number
          id: string
          rank: number
          result: string
          school_id: string
          tier: number
          user_id: string
          week_start: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grade: number
          group_no: number
          group_size: number
          id?: string
          rank: number
          result: string
          school_id: string
          tier: number
          user_id: string
          week_start: string
          xp: number
        }
        Update: {
          created_at?: string
          grade?: number
          group_no?: number
          group_size?: number
          id?: string
          rank?: number
          result?: string
          school_id?: string
          tier?: number
          user_id?: string
          week_start?: string
          xp?: number
        }
        Relationships: []
      }
      learning_methods: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          difficulty: string | null
          example: string | null
          id: string
          name: string
          slug: string | null
          steps_json: Json | null
          template_phases_json: Json | null
          time_range: string | null
          tips: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          difficulty?: string | null
          example?: string | null
          id?: string
          name: string
          slug?: string | null
          steps_json?: Json | null
          template_phases_json?: Json | null
          time_range?: string | null
          tips?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          difficulty?: string | null
          example?: string | null
          id?: string
          name?: string
          slug?: string | null
          steps_json?: Json | null
          template_phases_json?: Json | null
          time_range?: string | null
          tips?: string | null
        }
        Relationships: []
      }
      lesson_curriculum_coverage: {
        Row: {
          created_at: string
          curriculum_topic_id: string
          id: string
          lesson_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          curriculum_topic_id: string
          id?: string
          lesson_id: string
        }
        Update: {
          created_at?: string
          curriculum_topic_id?: string
          id?: string
          lesson_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_curriculum_coverage_curriculum_topic_id_fkey"
            columns: ["curriculum_topic_id"]
            isOneToOne: false
            referencedRelation: "curriculum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_curriculum_coverage_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "teacher_textbook_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_highlights: {
        Row: {
          block_id: string
          color: string | null
          created_at: string | null
          id: string
          lesson_id: string
          lesson_source: string
          note: string | null
          selected_text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          block_id: string
          color?: string | null
          created_at?: string | null
          id?: string
          lesson_id: string
          lesson_source: string
          note?: string | null
          selected_text: string
          user_id: string
        }
        Update: {
          block_id?: string
          color?: string | null
          created_at?: string | null
          id?: string
          lesson_id?: string
          lesson_source?: string
          note?: string | null
          selected_text?: string
          user_id?: string
        }
        Relationships: []
      }
      lesson_method_links: {
        Row: {
          catalog_lesson_id: string | null
          created_at: string
          created_by: string | null
          lesson_id: string | null
          lesson_plan_id: string | null
          method_id: string
        }
        ComputedFields: never
        Insert: {
          catalog_lesson_id?: string | null
          created_at?: string
          created_by?: string | null
          lesson_id?: string | null
          lesson_plan_id?: string | null
          method_id: string
        }
        Update: {
          catalog_lesson_id?: string | null
          created_at?: string
          created_by?: string | null
          lesson_id?: string | null
          lesson_plan_id?: string | null
          method_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_method_links_catalog_lesson_id_fkey"
            columns: ["catalog_lesson_id"]
            isOneToOne: false
            referencedRelation: "textbook_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_method_links_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "teacher_textbook_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_method_links_lesson_plan_id_fkey"
            columns: ["lesson_plan_id"]
            isOneToOne: false
            referencedRelation: "lesson_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_method_links_method_id_fkey"
            columns: ["method_id"]
            isOneToOne: false
            referencedRelation: "learning_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_placements: {
        Row: {
          class_id: string | null
          created_at: string
          grade_number: number
          id: string
          lesson_id: string
          scheduled_publish_at: string | null
          school_term: string
          scope_all_grades: boolean
          status: string
          subject_group_id: string | null
          subject_slug: string
          topic_id: string | null
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          created_at?: string
          grade_number: number
          id?: string
          lesson_id: string
          scheduled_publish_at?: string | null
          school_term?: string
          scope_all_grades?: boolean
          status?: string
          subject_group_id?: string | null
          subject_slug: string
          topic_id?: string | null
        }
        Update: {
          class_id?: string | null
          created_at?: string
          grade_number?: number
          id?: string
          lesson_id?: string
          scheduled_publish_at?: string | null
          school_term?: string
          scope_all_grades?: boolean
          status?: string
          subject_group_id?: string | null
          subject_slug?: string
          topic_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lesson_placements_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_placements_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "teacher_textbook_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_placements_subject_group_id_fkey"
            columns: ["subject_group_id"]
            isOneToOne: false
            referencedRelation: "subject_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_placements_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "textbook_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_plan_curriculum_coverage: {
        Row: {
          created_at: string
          curriculum_topic_id: string
          id: string
          lesson_plan_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          curriculum_topic_id: string
          id?: string
          lesson_plan_id: string
        }
        Update: {
          created_at?: string
          curriculum_topic_id?: string
          id?: string
          lesson_plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_plan_curriculum_coverage_curriculum_topic_id_fkey"
            columns: ["curriculum_topic_id"]
            isOneToOne: false
            referencedRelation: "curriculum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_plan_curriculum_coverage_lesson_plan_id_fkey"
            columns: ["lesson_plan_id"]
            isOneToOne: false
            referencedRelation: "lesson_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_plan_phases: {
        Row: {
          content: string | null
          created_at: string
          duration_min: number
          end_time: string | null
          equipment: string | null
          id: string
          lesson_date: string | null
          lesson_plan_id: string | null
          phase_key: string
          plan_title: string | null
          sort_order: number
          start_time: string | null
          subject: string | null
          teacher_id: string
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          duration_min?: number
          end_time?: string | null
          equipment?: string | null
          id?: string
          lesson_date?: string | null
          lesson_plan_id?: string | null
          phase_key: string
          plan_title?: string | null
          sort_order?: number
          start_time?: string | null
          subject?: string | null
          teacher_id: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          content?: string | null
          created_at?: string
          duration_min?: number
          end_time?: string | null
          equipment?: string | null
          id?: string
          lesson_date?: string | null
          lesson_plan_id?: string | null
          phase_key?: string
          plan_title?: string | null
          sort_order?: number
          start_time?: string | null
          subject?: string | null
          teacher_id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_plan_phases_lesson_plan_id_fkey"
            columns: ["lesson_plan_id"]
            isOneToOne: false
            referencedRelation: "lesson_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_plan_templates: {
        Row: {
          created_at: string
          description: string | null
          id: string
          phases_json: NonNullable<Json>
          teacher_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          phases_json: NonNullable<Json>
          teacher_id: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          phases_json?: NonNullable<Json>
          teacher_id?: string
          title?: string
        }
        Relationships: []
      }
      lesson_plans: {
        Row: {
          ai_generated: boolean
          ai_modified_at: string | null
          anonymous: boolean
          class_id: string | null
          commission_rate_locked: number | null
          copied_from_lesson_plan_id: string | null
          created_at: string
          grade_band: string
          group_id: string | null
          id: string
          input_data: NonNullable<Json>
          is_for_sale: boolean
          lesson_id: string | null
          lesson_ref_id: string | null
          lesson_source: string | null
          materials: NonNullable<Json>
          price: number | null
          shared_visibility: string
          slides: NonNullable<Json>
          student_description: string | null
          subject: string
          subject_id: string | null
          teacher_id: string
          teacher_instructions: string | null
          theme_id: string | null
          title: string
          updated_at: string
          visible_from: string | null
          visible_to_students: boolean
          worksheet_ids: string[]
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean
          ai_modified_at?: string | null
          anonymous?: boolean
          class_id?: string | null
          commission_rate_locked?: number | null
          copied_from_lesson_plan_id?: string | null
          created_at?: string
          grade_band?: string
          group_id?: string | null
          id?: string
          input_data?: NonNullable<Json>
          is_for_sale?: boolean
          lesson_id?: string | null
          lesson_ref_id?: string | null
          lesson_source?: string | null
          materials?: NonNullable<Json>
          price?: number | null
          shared_visibility?: string
          slides?: NonNullable<Json>
          student_description?: string | null
          subject?: string
          subject_id?: string | null
          teacher_id: string
          teacher_instructions?: string | null
          theme_id?: string | null
          title?: string
          updated_at?: string
          visible_from?: string | null
          visible_to_students?: boolean
          worksheet_ids?: string[]
        }
        Update: {
          ai_generated?: boolean
          ai_modified_at?: string | null
          anonymous?: boolean
          class_id?: string | null
          commission_rate_locked?: number | null
          copied_from_lesson_plan_id?: string | null
          created_at?: string
          grade_band?: string
          group_id?: string | null
          id?: string
          input_data?: NonNullable<Json>
          is_for_sale?: boolean
          lesson_id?: string | null
          lesson_ref_id?: string | null
          lesson_source?: string | null
          materials?: NonNullable<Json>
          price?: number | null
          shared_visibility?: string
          slides?: NonNullable<Json>
          student_description?: string | null
          subject?: string
          subject_id?: string | null
          teacher_id?: string
          teacher_instructions?: string | null
          theme_id?: string | null
          title?: string
          updated_at?: string
          visible_from?: string | null
          visible_to_students?: boolean
          worksheet_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "lesson_plans_copied_from_lesson_plan_id_fkey"
            columns: ["copied_from_lesson_plan_id"]
            isOneToOne: false
            referencedRelation: "lesson_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_plans_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "textbook_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_plans_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_reflections: {
        Row: {
          class_id: string | null
          created_at: string
          id: string
          lesson_plan_id: string | null
          quick_notes: string | null
          rating: number | null
          reflection_date: string | null
          subject: string | null
          teacher_id: string
          what_to_change: string | null
          what_worked: string | null
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          created_at?: string
          id?: string
          lesson_plan_id?: string | null
          quick_notes?: string | null
          rating?: number | null
          reflection_date?: string | null
          subject?: string | null
          teacher_id: string
          what_to_change?: string | null
          what_worked?: string | null
        }
        Update: {
          class_id?: string | null
          created_at?: string
          id?: string
          lesson_plan_id?: string | null
          quick_notes?: string | null
          rating?: number | null
          reflection_date?: string | null
          subject?: string | null
          teacher_id?: string
          what_to_change?: string | null
          what_worked?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lesson_reflections_lesson_plan_id_fkey"
            columns: ["lesson_plan_id"]
            isOneToOne: false
            referencedRelation: "lesson_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_topic_assignments: {
        Row: {
          class_id: string | null
          created_at: string
          id: string
          lesson_id: string
          scheduled_publish_at: string | null
          school_term: string
          scope_all_grades: boolean
          sort_order: number
          status: string
          subject_group_id: string | null
          topic_id: string
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          created_at?: string
          id?: string
          lesson_id: string
          scheduled_publish_at?: string | null
          school_term?: string
          scope_all_grades?: boolean
          sort_order?: number
          status?: string
          subject_group_id?: string | null
          topic_id: string
        }
        Update: {
          class_id?: string | null
          created_at?: string
          id?: string
          lesson_id?: string
          scheduled_publish_at?: string | null
          school_term?: string
          scope_all_grades?: boolean
          sort_order?: number
          status?: string
          subject_group_id?: string | null
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_topic_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_topic_assignments_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "textbook_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_topic_assignments_subject_group_id_fkey"
            columns: ["subject_group_id"]
            isOneToOne: false
            referencedRelation: "subject_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_topic_assignments_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "textbook_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_topics: {
        Row: {
          class_id: string | null
          created_at: string
          group_id: string | null
          id: string
          lesson_date: string
          materials: NonNullable<Json>
          note: string | null
          subject: string
          teacher_id: string
          topic: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          lesson_date: string
          materials?: NonNullable<Json>
          note?: string | null
          subject: string
          teacher_id: string
          topic?: string | null
          updated_at?: string
        }
        Update: {
          class_id?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          lesson_date?: string
          materials?: NonNullable<Json>
          note?: string | null
          subject?: string
          teacher_id?: string
          topic?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      lessons: {
        Row: {
          content: string
          created_at: string
          id: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      license_inquiries: {
        Row: {
          consent_accepted_at: string | null
          consent_terms_version: string | null
          created_at: string
          email: string | null
          email_error: string | null
          email_status: string
          handled_at: string | null
          handled_by: string | null
          handled_note: string | null
          handled_status: string
          id: string
          message: string | null
          name: string | null
          organization: string | null
          phone: string | null
          plan: string | null
          role: string | null
          source: string
          student_count: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consent_accepted_at?: string | null
          consent_terms_version?: string | null
          created_at?: string
          email?: string | null
          email_error?: string | null
          email_status?: string
          handled_at?: string | null
          handled_by?: string | null
          handled_note?: string | null
          handled_status?: string
          id?: string
          message?: string | null
          name?: string | null
          organization?: string | null
          phone?: string | null
          plan?: string | null
          role?: string | null
          source?: string
          student_count?: string | null
          updated_at?: string
        }
        Update: {
          consent_accepted_at?: string | null
          consent_terms_version?: string | null
          created_at?: string
          email?: string | null
          email_error?: string | null
          email_status?: string
          handled_at?: string | null
          handled_by?: string | null
          handled_note?: string | null
          handled_status?: string
          id?: string
          message?: string | null
          name?: string | null
          organization?: string | null
          phone?: string | null
          plan?: string | null
          role?: string | null
          source?: string
          student_count?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      live_session_drafts: {
        Row: {
          created_at: string
          id: string
          session_id: string
          slide: NonNullable<Json>
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          session_id: string
          slide?: NonNullable<Json>
          teacher_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          session_id?: string
          slide?: NonNullable<Json>
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_session_drafts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_session_drafts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions_player_view"
            referencedColumns: ["id"]
          },
        ]
      }
      login_attempts: {
        Row: {
          attempted_at: string
          id: number
          identifier: string
          ip_address: string | null
          success: boolean
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          id?: number
          identifier: string
          ip_address?: string | null
          success?: boolean
        }
        Update: {
          attempted_at?: string
          id?: number
          identifier?: string
          ip_address?: string | null
          success?: boolean
        }
        Relationships: []
      }
      marketplace_settings: {
        Row: {
          created_at: string
          current_phase: string
          founding_commission_percent: number
          founding_lock_years: number
          founding_threshold_type: string
          founding_threshold_value: number
          id: string
          standard_commission_percent: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_phase?: string
          founding_commission_percent?: number
          founding_lock_years?: number
          founding_threshold_type?: string
          founding_threshold_value?: number
          id?: string
          standard_commission_percent?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_phase?: string
          founding_commission_percent?: number
          founding_lock_years?: number
          founding_threshold_type?: string
          founding_threshold_value?: number
          id?: string
          standard_commission_percent?: number
          updated_at?: string
        }
        Relationships: []
      }
      marketplace_subscriptions: {
        Row: {
          amount_paid: number
          created_at: string
          expires_at: string | null
          id: string
          starts_at: string
          status: string
          subscriber_id: string
          subscriber_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          created_at?: string
          expires_at?: string | null
          id?: string
          starts_at?: string
          status?: string
          subscriber_id: string
          subscriber_type?: string
          updated_at?: string
        }
        Update: {
          amount_paid?: number
          created_at?: string
          expires_at?: string | null
          id?: string
          starts_at?: string
          status?: string
          subscriber_id?: string
          subscriber_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      marketplace_usage_events: {
        Row: {
          content_id: string
          content_type: string
          creator_id: string
          event_type: string
          id: string
          occurred_at: string
          subscription_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          content_id: string
          content_type: string
          creator_id: string
          event_type: string
          id?: string
          occurred_at?: string
          subscription_id: string
          weight?: number
        }
        Update: {
          content_id?: string
          content_type?: string
          creator_id?: string
          event_type?: string
          id?: string
          occurred_at?: string
          subscription_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_usage_events_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "marketplace_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      message_attachments: {
        Row: {
          content_type: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          message_id: string
        }
        ComputedFields: never
        Insert: {
          content_type: string
          file_name: string
          file_path: string
          file_size?: number
          id?: string
          message_id: string
        }
        Update: {
          content_type?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          message_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reports: {
        Row: {
          created_at: string
          id: string
          message_id: string
          reason: string | null
          reporter_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          reason?: string | null
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          reason?: string | null
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reports_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          edited_at: string | null
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          conversation_id: string
          created_at?: string
          edited_at?: string | null
          id?: string
          sender_id?: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notebook_pages: {
        Row: {
          background_style: string
          content: NonNullable<Json>
          created_at: string
          id: string
          notebook_id: string
          page_order: number
          section: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          background_style?: string
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          notebook_id: string
          page_order?: number
          section?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          background_style?: string
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          notebook_id?: string
          page_order?: number
          section?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notebook_pages_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: false
            referencedRelation: "notebooks"
            referencedColumns: ["id"]
          },
        ]
      }
      notebooks: {
        Row: {
          cover_color: string | null
          created_at: string
          id: string
          owner_id: string
          related_class_id: string | null
          related_group_id: string | null
          related_lesson_id: string | null
          subject: string | null
          subject_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_color?: string | null
          created_at?: string
          id?: string
          owner_id: string
          related_class_id?: string | null
          related_group_id?: string | null
          related_lesson_id?: string | null
          subject?: string | null
          subject_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          cover_color?: string | null
          created_at?: string
          id?: string
          owner_id?: string
          related_class_id?: string | null
          related_group_id?: string | null
          related_lesson_id?: string | null
          subject?: string | null
          subject_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notebooks_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_related_class_id_fkey"
            columns: ["related_class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_related_group_id_fkey"
            columns: ["related_group_id"]
            isOneToOne: false
            referencedRelation: "subject_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_related_lesson_id_fkey"
            columns: ["related_lesson_id"]
            isOneToOne: false
            referencedRelation: "textbook_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_broadcasts: {
        Row: {
          content: string
          created_at: string
          error_message: string | null
          id: string
          is_manual: boolean
          link: string | null
          receiver_ids: string[]
          receiver_type: string
          recipient_count: number
          scheduled_at: string | null
          sender_id: string
          sender_role: string
          sent_at: string | null
          status: string
          title: string
          type: string
          updated_at: string
          _resolve_broadcast_recipients: {
            recipient_id: string
          } | null
        }
        ComputedFields: "_resolve_broadcast_recipients"
        Insert: {
          content?: string
          created_at?: string
          error_message?: string | null
          id?: string
          is_manual?: boolean
          link?: string | null
          receiver_ids?: string[]
          receiver_type: string
          recipient_count?: number
          scheduled_at?: string | null
          sender_id: string
          sender_role: string
          sent_at?: string | null
          status?: string
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          error_message?: string | null
          id?: string
          is_manual?: boolean
          link?: string | null
          receiver_ids?: string[]
          receiver_type?: string
          recipient_count?: number
          scheduled_at?: string | null
          sender_id?: string
          sender_role?: string
          sent_at?: string | null
          status?: string
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          broadcast_id: string | null
          created_at: string
          id: string
          is_manual: boolean
          link: string | null
          payload: NonNullable<Json>
          read_at: string | null
          receiver_type: string | null
          recipient_id: string
          sender_id: string | null
          sender_role: string | null
          sent_at: string | null
          status: string
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          broadcast_id?: string | null
          created_at?: string
          id?: string
          is_manual?: boolean
          link?: string | null
          payload?: NonNullable<Json>
          read_at?: string | null
          receiver_type?: string | null
          recipient_id: string
          sender_id?: string | null
          sender_role?: string | null
          sent_at?: string | null
          status?: string
          title: string
          type: string
        }
        Update: {
          body?: string
          broadcast_id?: string | null
          created_at?: string
          id?: string
          is_manual?: boolean
          link?: string | null
          payload?: NonNullable<Json>
          read_at?: string | null
          receiver_type?: string | null
          recipient_id?: string
          sender_id?: string | null
          sender_role?: string | null
          sent_at?: string | null
          status?: string
          title?: string
          type?: string
        }
        Relationships: []
      }
      parent_messages: {
        Row: {
          content: string
          created_at: string
          direction: string
          id: string
          parent_id: string
          read_at: string | null
          student_id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          direction: string
          id?: string
          parent_id: string
          read_at?: string | null
          student_id: string
          teacher_id: string
        }
        Update: {
          content?: string
          created_at?: string
          direction?: string
          id?: string
          parent_id?: string
          read_at?: string | null
          student_id?: string
          teacher_id?: string
        }
        Relationships: []
      }
      parent_student_links: {
        Row: {
          created_at: string | null
          id: string
          parent_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          parent_id: string
          student_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          parent_id?: string
          student_id?: string
        }
        Relationships: []
      }
      password_reset_tokens: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          token_hash: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          token_hash: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          token_hash?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      podcast_episodes: {
        Row: {
          audio_url: string | null
          blocks: NonNullable<Json>
          created_at: string
          duration: string | null
          excerpt: string | null
          id: string
          published_date: string
          sort_order: number
          status: string
          thumbnail_url: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audio_url?: string | null
          blocks?: NonNullable<Json>
          created_at?: string
          duration?: string | null
          excerpt?: string | null
          id?: string
          published_date?: string
          sort_order?: number
          status?: string
          thumbnail_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          audio_url?: string | null
          blocks?: NonNullable<Json>
          created_at?: string
          duration?: string | null
          excerpt?: string | null
          id?: string
          published_date?: string
          sort_order?: number
          status?: string
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      practice_attachment_deletions: {
        Row: {
          attachment_id: string
          deleted_at: string
          deleted_by: string
          entry_id: string
          id: string
          school_id: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_id: string
          deleted_at?: string
          deleted_by: string
          entry_id: string
          id?: string
          school_id: string
          week_id: string
        }
        Update: {
          attachment_id?: string
          deleted_at?: string
          deleted_by?: string
          entry_id?: string
          id?: string
          school_id?: string
          week_id?: string
        }
        Relationships: []
      }
      practice_attendance: {
        Row: {
          class_id: string
          correction_reason: string | null
          day: string
          id: string
          school_id: string
          set_at: string
          set_by: string
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          correction_reason?: string | null
          day: string
          id?: string
          school_id: string
          set_at?: string
          set_by: string
          status: string
          student_id: string
        }
        Update: {
          class_id?: string
          correction_reason?: string | null
          day?: string
          id?: string
          school_id?: string
          set_at?: string
          set_by?: string
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_attendance_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_attendance_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_attendance_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_companies: {
        Row: {
          address: string
          archived_at: string | null
          created_at: string
          created_by: string
          id: string
          name: string
          registration_number: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          archived_at?: string | null
          created_at?: string
          created_by?: string
          id?: string
          name: string
          registration_number?: string
          school_id: string
        }
        Update: {
          address?: string
          archived_at?: string | null
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          registration_number?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_companies_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_companies_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_diary_attachments: {
        Row: {
          byte_size: number
          created_at: string
          entry_id: string
          id: string
          mime_type: string
          object_key: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          byte_size: number
          created_at?: string
          entry_id: string
          id?: string
          mime_type: string
          object_key: string
          uploaded_by: string
        }
        Update: {
          byte_size?: number
          created_at?: string
          entry_id?: string
          id?: string
          mime_type?: string
          object_key?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_diary_attachments_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "practice_diary_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_diary_entries: {
        Row: {
          absent: boolean
          created_at: string
          description: string
          hours: number | null
          id: string
          minor_declared: boolean
          student_id: string
          time_from: string
          time_to: string
          updated_at: string
          week_id: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          absent?: boolean
          created_at?: string
          description?: string
          hours?: never
          id?: string
          minor_declared?: boolean
          student_id: string
          time_from: string
          time_to: string
          updated_at?: string
          week_id: string
          work_date: string
        }
        Update: {
          absent?: boolean
          created_at?: string
          description?: string
          hours?: never
          id?: string
          minor_declared?: boolean
          student_id?: string
          time_from?: string
          time_to?: string
          updated_at?: string
          week_id?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_diary_entries_week_id_student_id_fkey"
            columns: ["week_id", "student_id"]
            isOneToOne: false
            referencedRelation: "practice_diary_weeks"
            referencedColumns: ["id", "student_id"]
          },
        ]
      }
      practice_diary_entry_employer_edits: {
        Row: {
          access_id: string | null
          created_at: string
          entry_id: string
          id: string
          new_absent: boolean
          new_time_from: string
          new_time_to: string
          note: string | null
          old_absent: boolean
          old_time_from: string
          old_time_to: string
          responsible_name: string
          session_id: string | null
          student_id: string
          txid: number
          week_id: string
        }
        ComputedFields: never
        Insert: {
          access_id?: string | null
          created_at?: string
          entry_id: string
          id?: string
          new_absent: boolean
          new_time_from: string
          new_time_to: string
          note?: string | null
          old_absent: boolean
          old_time_from: string
          old_time_to: string
          responsible_name: string
          session_id?: string | null
          student_id: string
          txid?: number
          week_id: string
        }
        Update: {
          access_id?: string | null
          created_at?: string
          entry_id?: string
          id?: string
          new_absent?: boolean
          new_time_from?: string
          new_time_to?: string
          note?: string | null
          old_absent?: boolean
          old_time_from?: string
          old_time_to?: string
          responsible_name?: string
          session_id?: string | null
          student_id?: string
          txid?: number
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_diary_entry_employer_edits_access_id_fkey"
            columns: ["access_id"]
            isOneToOne: false
            referencedRelation: "practice_portal_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_diary_entry_employer_edits_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "practice_diary_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_diary_entry_employer_edits_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "practice_diary_weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_diary_weeks: {
        Row: {
          class_id: string
          confirmed_at: string | null
          created_at: string
          id: string
          placement_id: string
          school_id: string
          status: string
          student_id: string
          submitted_at: string | null
          week_start: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          confirmed_at?: string | null
          created_at?: string
          id?: string
          placement_id: string
          school_id: string
          status?: string
          student_id: string
          submitted_at?: string | null
          week_start: string
        }
        Update: {
          class_id?: string
          confirmed_at?: string | null
          created_at?: string
          id?: string
          placement_id?: string
          school_id?: string
          status?: string
          student_id?: string
          submitted_at?: string | null
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_diary_weeks_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_diary_weeks_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "practice_placements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_diary_weeks_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_diary_weeks_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_employer_contacts: {
        Row: {
          company_id: string | null
          created_at: string
          created_by: string
          email: string
          ended_at: string | null
          id: string
          is_primary: boolean
          kind: string
          name: string
          note: string
          phone: string
          role: string
          school_id: string
          workplace_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          created_by?: string
          email?: string
          ended_at?: string | null
          id?: string
          is_primary?: boolean
          kind?: string
          name?: string
          note?: string
          phone?: string
          role?: string
          school_id: string
          workplace_id?: string | null
        }
        Update: {
          company_id?: string | null
          created_at?: string
          created_by?: string
          email?: string
          ended_at?: string | null
          id?: string
          is_primary?: boolean
          kind?: string
          name?: string
          note?: string
          phone?: string
          role?: string
          school_id?: string
          workplace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "practice_employer_contacts_company_id_school_id_fkey"
            columns: ["company_id", "school_id"]
            isOneToOne: false
            referencedRelation: "practice_companies"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "practice_employer_contacts_workplace_id_school_id_fkey"
            columns: ["workplace_id", "school_id"]
            isOneToOne: false
            referencedRelation: "practice_workplaces"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      practice_placements: {
        Row: {
          class_id: string
          created_at: string
          created_by: string
          ended_at: string | null
          id: string
          note: string
          school_id: string
          student_id: string
          valid_from: string
          valid_to: string
          workplace_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          created_by?: string
          ended_at?: string | null
          id?: string
          note?: string
          school_id: string
          student_id: string
          valid_from: string
          valid_to: string
          workplace_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          created_by?: string
          ended_at?: string | null
          id?: string
          note?: string
          school_id?: string
          student_id?: string
          valid_from?: string
          valid_to?: string
          workplace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_placements_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_placements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_placements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_placements_workplace_id_school_id_fkey"
            columns: ["workplace_id", "school_id"]
            isOneToOne: false
            referencedRelation: "practice_workplaces"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      practice_portal_access: {
        Row: {
          accepted_at: string | null
          consent_version: string | null
          created_at: string
          created_by: string
          email: string | null
          email_verified_at: string | null
          expires_at: string
          id: string
          pin_hash: string
          require_email: boolean
          responsible_name: string | null
          revoked_at: string | null
          token_hash: string
          workplace_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          consent_version?: string | null
          created_at?: string
          created_by: string
          email?: string | null
          email_verified_at?: string | null
          expires_at?: string
          id?: string
          pin_hash: string
          require_email?: boolean
          responsible_name?: string | null
          revoked_at?: string | null
          token_hash: string
          workplace_id: string
        }
        Update: {
          accepted_at?: string | null
          consent_version?: string | null
          created_at?: string
          created_by?: string
          email?: string | null
          email_verified_at?: string | null
          expires_at?: string
          id?: string
          pin_hash?: string
          require_email?: boolean
          responsible_name?: string | null
          revoked_at?: string | null
          token_hash?: string
          workplace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_portal_access_workplace_id_fkey"
            columns: ["workplace_id"]
            isOneToOne: true
            referencedRelation: "practice_workplaces"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_portal_audit: {
        Row: {
          access_id: string | null
          actor_id: string | null
          created_at: string
          event: string
          id: string
          responsible_name: string | null
          session_id: string | null
          week_id: string | null
        }
        ComputedFields: never
        Insert: {
          access_id?: string | null
          actor_id?: string | null
          created_at?: string
          event: string
          id?: string
          responsible_name?: string | null
          session_id?: string | null
          week_id?: string | null
        }
        Update: {
          access_id?: string | null
          actor_id?: string | null
          created_at?: string
          event?: string
          id?: string
          responsible_name?: string | null
          session_id?: string | null
          week_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "practice_portal_audit_access_id_fkey"
            columns: ["access_id"]
            isOneToOne: false
            referencedRelation: "practice_portal_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_portal_audit_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "practice_portal_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_portal_audit_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "practice_diary_weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_portal_confirmations: {
        Row: {
          access_id: string
          confirmed_hours: number
          created_at: string
          evaluation: string
          grade: number | null
          id: string
          invalidated_at: string | null
          not_graded: boolean
          responsible_name: string
          session_id: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          access_id: string
          confirmed_hours: number
          created_at?: string
          evaluation?: string
          grade?: number | null
          id?: string
          invalidated_at?: string | null
          not_graded?: boolean
          responsible_name: string
          session_id: string
          week_id: string
        }
        Update: {
          access_id?: string
          confirmed_hours?: number
          created_at?: string
          evaluation?: string
          grade?: number | null
          id?: string
          invalidated_at?: string | null
          not_graded?: boolean
          responsible_name?: string
          session_id?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_portal_confirmations_access_id_fkey"
            columns: ["access_id"]
            isOneToOne: false
            referencedRelation: "practice_portal_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_portal_confirmations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "practice_portal_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_portal_confirmations_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "practice_diary_weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_portal_otp_codes: {
        Row: {
          access_id: string
          code_hash: string
          created_at: string
          email: string
          expires_at: string
          failures: number
          id: string
          responsible_name: string | null
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          access_id: string
          code_hash: string
          created_at?: string
          email: string
          expires_at: string
          failures?: number
          id?: string
          responsible_name?: string | null
          used_at?: string | null
        }
        Update: {
          access_id?: string
          code_hash?: string
          created_at?: string
          email?: string
          expires_at?: string
          failures?: number
          id?: string
          responsible_name?: string | null
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "practice_portal_otp_codes_access_id_fkey"
            columns: ["access_id"]
            isOneToOne: false
            referencedRelation: "practice_portal_access"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_portal_pin_attempts: {
        Row: {
          failures: number
          locked_until: string | null
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          failures?: number
          locked_until?: string | null
          token_hash: string
          updated_at?: string
        }
        Update: {
          failures?: number
          locked_until?: string | null
          token_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      practice_portal_request_limits: {
        Row: {
          key_hash: string
          requests: number
          window_started: string
        }
        ComputedFields: never
        Insert: {
          key_hash: string
          requests?: number
          window_started?: string
        }
        Update: {
          key_hash?: string
          requests?: number
          window_started?: string
        }
        Relationships: []
      }
      practice_portal_sessions: {
        Row: {
          access_id: string
          id: string
          last_activity: string
          nonce_hash: string
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          access_id: string
          id: string
          last_activity?: string
          nonce_hash: string
          revoked_at?: string | null
        }
        Update: {
          access_id?: string
          id?: string
          last_activity?: string
          nonce_hash?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "practice_portal_sessions_access_id_fkey"
            columns: ["access_id"]
            isOneToOne: false
            referencedRelation: "practice_portal_access"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_rotation_exceptions: {
        Row: {
          class_id: string
          created_at: string
          created_by: string
          ended_at: string | null
          id: string
          mode: string
          note: string
          school_id: string
          student_id: string | null
          valid_from: string
          valid_to: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          created_by?: string
          ended_at?: string | null
          id?: string
          mode: string
          note: string
          school_id: string
          student_id?: string | null
          valid_from: string
          valid_to: string
        }
        Update: {
          class_id?: string
          created_at?: string
          created_by?: string
          ended_at?: string | null
          id?: string
          mode?: string
          note?: string
          school_id?: string
          student_id?: string | null
          valid_from?: string
          valid_to?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_rotation_exceptions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_rotation_exceptions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_rotation_exceptions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_rotation_presets: {
        Row: {
          class_id: string
          created_at: string
          created_by: string
          ended_at: string | null
          fixed_block: boolean
          id: string
          note: string
          school_id: string
          student_id: string | null
          valid_from: string
          valid_to: string
          week_parity: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          created_by?: string
          ended_at?: string | null
          fixed_block?: boolean
          id?: string
          note?: string
          school_id: string
          student_id?: string | null
          valid_from: string
          valid_to: string
          week_parity?: string
          weekdays: number[]
        }
        Update: {
          class_id?: string
          created_at?: string
          created_by?: string
          ended_at?: string | null
          fixed_block?: boolean
          id?: string
          note?: string
          school_id?: string
          student_id?: string | null
          valid_from?: string
          valid_to?: string
          week_parity?: string
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "practice_rotation_presets_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_rotation_presets_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_rotation_presets_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_week_checks: {
        Row: {
          checked_at: string
          checked_by: string
          id: string
          revoked_at: string | null
          revoked_by: string | null
          week_id: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          checked_by: string
          id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          week_id: string
        }
        Update: {
          checked_at?: string
          checked_by?: string
          id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_week_checks_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "practice_diary_weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_week_returns: {
        Row: {
          id: string
          reason: string
          resubmitted_at: string | null
          returned_at: string
          returned_by: string | null
          returned_by_name: string | null
          returned_source: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          reason: string
          resubmitted_at?: string | null
          returned_at?: string
          returned_by?: string | null
          returned_by_name?: string | null
          returned_source: string
          week_id: string
        }
        Update: {
          id?: string
          reason?: string
          resubmitted_at?: string | null
          returned_at?: string
          returned_by?: string | null
          returned_by_name?: string | null
          returned_source?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_week_returns_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "practice_diary_weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_week_reviews: {
        Row: {
          correction_note: string
          created_at: string
          evaluation: string
          grade: number | null
          id: string
          not_graded: boolean
          previous_id: string | null
          recorded_by: string
          recorded_for: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          correction_note?: string
          created_at?: string
          evaluation?: string
          grade?: number | null
          id?: string
          not_graded?: boolean
          previous_id?: string | null
          recorded_by: string
          recorded_for?: string
          week_id: string
        }
        Update: {
          correction_note?: string
          created_at?: string
          evaluation?: string
          grade?: number | null
          id?: string
          not_graded?: boolean
          previous_id?: string | null
          recorded_by?: string
          recorded_for?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_week_reviews_previous_id_fkey"
            columns: ["previous_id"]
            isOneToOne: true
            referencedRelation: "practice_week_reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_week_reviews_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "practice_diary_weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_workplace_agreements: {
        Row: {
          created_at: string
          created_by: string
          id: string
          note: string
          school_id: string
          status: string
          valid_from: string
          valid_to: string | null
          workplace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          note?: string
          school_id: string
          status: string
          valid_from: string
          valid_to?: string | null
          workplace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          note?: string
          school_id?: string
          status?: string
          valid_from?: string
          valid_to?: string | null
          workplace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_workplace_agreements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_workplace_agreements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_workplace_agreements_workplace_id_school_id_fkey"
            columns: ["workplace_id", "school_id"]
            isOneToOne: false
            referencedRelation: "practice_workplaces"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      practice_workplace_contact_details: {
        Row: {
          created_at: string
          created_by: string
          email: string
          ended_at: string | null
          id: string
          is_primary: boolean
          name: string
          phone: string
          role: string
          school_id: string
          workplace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          email?: string
          ended_at?: string | null
          id?: string
          is_primary?: boolean
          name: string
          phone?: string
          role?: string
          school_id: string
          workplace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          email?: string
          ended_at?: string | null
          id?: string
          is_primary?: boolean
          name?: string
          phone?: string
          role?: string
          school_id?: string
          workplace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_workplace_contact_details_workplace_id_school_id_fkey"
            columns: ["workplace_id", "school_id"]
            isOneToOne: false
            referencedRelation: "practice_workplaces"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      practice_workplace_contacts: {
        Row: {
          contact: string
          created_at: string
          created_by: string
          id: string
          name: string
          school_id: string
          valid_from: string
          valid_to: string | null
          workplace_id: string
        }
        ComputedFields: never
        Insert: {
          contact?: string
          created_at?: string
          created_by?: string
          id?: string
          name: string
          school_id: string
          valid_from: string
          valid_to?: string | null
          workplace_id: string
        }
        Update: {
          contact?: string
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          school_id?: string
          valid_from?: string
          valid_to?: string | null
          workplace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_workplace_contacts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_workplace_contacts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_workplace_contacts_workplace_id_school_id_fkey"
            columns: ["workplace_id", "school_id"]
            isOneToOne: false
            referencedRelation: "practice_workplaces"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      practice_workplace_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          created_by: string
          expires_at: string
          id: string
          revoked_at: string | null
          school_id: string
          sent_at: string | null
          status: string
          token_hash: string
          workplace_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          created_by?: string
          expires_at: string
          id?: string
          revoked_at?: string | null
          school_id: string
          sent_at?: string | null
          status?: string
          token_hash: string
          workplace_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          school_id?: string
          sent_at?: string | null
          status?: string
          token_hash?: string
          workplace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_workplace_invitations_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_workplace_invitations_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_workplace_invitations_workplace_id_school_id_fkey"
            columns: ["workplace_id", "school_id"]
            isOneToOne: false
            referencedRelation: "practice_workplaces"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      practice_workplaces: {
        Row: {
          address: string
          archived_at: string | null
          company_id: string
          created_at: string
          created_by: string
          field_keys: string[]
          id: string
          name: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          archived_at?: string | null
          company_id: string
          created_at?: string
          created_by?: string
          field_keys: string[]
          id?: string
          name: string
          school_id: string
        }
        Update: {
          address?: string
          archived_at?: string | null
          company_id?: string
          created_at?: string
          created_by?: string
          field_keys?: string[]
          id?: string
          name?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_workplaces_company_id_school_id_fkey"
            columns: ["company_id", "school_id"]
            isOneToOne: false
            referencedRelation: "practice_companies"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "practice_workplaces_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_workplaces_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      preview_students: {
        Row: {
          created_at: string
          owner_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          owner_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          owner_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "preview_students_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preview_students_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_credentials: {
        Row: {
          encrypted_password: string | null
          pin_hash: string | null
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          encrypted_password?: string | null
          pin_hash?: string | null
          profile_id: string
          updated_at?: string
        }
        Update: {
          encrypted_password?: string | null
          pin_hash?: string | null
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_credentials_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          academic_title: string | null
          accessibility_settings: NonNullable<Json>
          created_at: string
          email: string
          email_notifications_enabled: boolean
          field_of_study: string
          first_name: string
          id: string
          last_active_at: string | null
          last_name: string
          parent_email: string | null
          parent_email_notifications: boolean
          preferred_view: string | null
          school: string
          school_id: string | null
          status: Database["public"]["Enums"]["account_status"]
          student_code: string | null
          updated_at: string
          username: string | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          academic_title?: string | null
          accessibility_settings?: NonNullable<Json>
          created_at?: string
          email?: string
          email_notifications_enabled?: boolean
          field_of_study?: string
          first_name?: string
          id: string
          last_active_at?: string | null
          last_name?: string
          parent_email?: string | null
          parent_email_notifications?: boolean
          preferred_view?: string | null
          school?: string
          school_id?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          student_code?: string | null
          updated_at?: string
          username?: string | null
          year?: number | null
        }
        Update: {
          academic_title?: string | null
          accessibility_settings?: NonNullable<Json>
          created_at?: string
          email?: string
          email_notifications_enabled?: boolean
          field_of_study?: string
          first_name?: string
          id?: string
          last_active_at?: string | null
          last_name?: string
          parent_email?: string | null
          parent_email_notifications?: boolean
          preferred_view?: string | null
          school?: string
          school_id?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          student_code?: string | null
          updated_at?: string
          username?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_used_at: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      question_bank_items: {
        Row: {
          choices: Json | null
          correct_answer: string | null
          correct_index: number | null
          created_at: string
          curriculum_topic_id: string | null
          id: string
          is_demo_seed: boolean
          is_true: boolean | null
          question_text: string
          question_type: string
          subject: string | null
          subject_id: string | null
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          choices?: Json | null
          correct_answer?: string | null
          correct_index?: number | null
          created_at?: string
          curriculum_topic_id?: string | null
          id?: string
          is_demo_seed?: boolean
          is_true?: boolean | null
          question_text: string
          question_type: string
          subject?: string | null
          subject_id?: string | null
          teacher_id: string
          updated_at?: string
        }
        Update: {
          choices?: Json | null
          correct_answer?: string | null
          correct_index?: number | null
          created_at?: string
          curriculum_topic_id?: string | null
          id?: string
          is_demo_seed?: boolean
          is_true?: boolean | null
          question_text?: string
          question_type?: string
          subject?: string | null
          subject_id?: string | null
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_bank_items_curriculum_topic_id_fkey"
            columns: ["curriculum_topic_id"]
            isOneToOne: false
            referencedRelation: "curriculum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_bank_items_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_bank_items_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_reservations: {
        Row: {
          created_at: string
          date: string
          id: string
          purpose_note: string | null
          quantity: number
          recurrence_group_id: string | null
          reserved_by: string
          resource_id: string
          returned_at: string | null
          schedule_entry_id: string | null
          status: string
          time_from: string
          time_to: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          id?: string
          purpose_note?: string | null
          quantity?: number
          recurrence_group_id?: string | null
          reserved_by: string
          resource_id: string
          returned_at?: string | null
          schedule_entry_id?: string | null
          status?: string
          time_from: string
          time_to: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          purpose_note?: string | null
          quantity?: number
          recurrence_group_id?: string | null
          reserved_by?: string
          resource_id?: string
          returned_at?: string | null
          schedule_entry_id?: string | null
          status?: string
          time_from?: string
          time_to?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_reservations_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "school_resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_reservations_schedule_entry_id_fkey"
            columns: ["schedule_entry_id"]
            isOneToOne: false
            referencedRelation: "class_schedule_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      retention_config: {
        Row: {
          batch_size: number
          email_content_days: number
          email_row_days: number
          id: boolean
          website_chat_days: number
        }
        ComputedFields: never
        Insert: {
          batch_size?: number
          email_content_days?: number
          email_row_days?: number
          id?: boolean
          website_chat_days?: number
        }
        Update: {
          batch_size?: number
          email_content_days?: number
          email_row_days?: number
          id?: boolean
          website_chat_days?: number
        }
        Relationships: []
      }
      rubric_criteria: {
        Row: {
          created_at: string
          id: string
          rubric_id: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          rubric_id: string
          sort_order?: number
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          rubric_id?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "rubric_criteria_rubric_id_fkey"
            columns: ["rubric_id"]
            isOneToOne: false
            referencedRelation: "grading_rubrics"
            referencedColumns: ["id"]
          },
        ]
      }
      rubric_evaluation_scores: {
        Row: {
          created_at: string
          criterion_id: string
          evaluation_id: string
          id: string
          level_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criterion_id: string
          evaluation_id: string
          id?: string
          level_id: string
        }
        Update: {
          created_at?: string
          criterion_id?: string
          evaluation_id?: string
          id?: string
          level_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rubric_evaluation_scores_criterion_id_fkey"
            columns: ["criterion_id"]
            isOneToOne: false
            referencedRelation: "rubric_criteria"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubric_evaluation_scores_evaluation_id_fkey"
            columns: ["evaluation_id"]
            isOneToOne: false
            referencedRelation: "rubric_evaluations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubric_evaluation_scores_level_id_fkey"
            columns: ["level_id"]
            isOneToOne: false
            referencedRelation: "rubric_levels"
            referencedColumns: ["id"]
          },
        ]
      }
      rubric_evaluations: {
        Row: {
          created_at: string
          id: string
          portfolio_item_id: string
          rubric_id: string
          teacher_id: string
          total_points: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          portfolio_item_id: string
          rubric_id: string
          teacher_id: string
          total_points?: number
        }
        Update: {
          created_at?: string
          id?: string
          portfolio_item_id?: string
          rubric_id?: string
          teacher_id?: string
          total_points?: number
        }
        Relationships: [
          {
            foreignKeyName: "rubric_evaluations_portfolio_item_id_fkey"
            columns: ["portfolio_item_id"]
            isOneToOne: false
            referencedRelation: "student_portfolio_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubric_evaluations_rubric_id_fkey"
            columns: ["rubric_id"]
            isOneToOne: false
            referencedRelation: "grading_rubrics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubric_evaluations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rubric_levels: {
        Row: {
          created_at: string
          criterion_id: string
          id: string
          label: string
          points: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criterion_id: string
          id?: string
          label: string
          points?: number
          sort_order?: number
        }
        Update: {
          created_at?: string
          criterion_id?: string
          id?: string
          label?: string
          points?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "rubric_levels_criterion_id_fkey"
            columns: ["criterion_id"]
            isOneToOne: false
            referencedRelation: "rubric_criteria"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_exception_notes: {
        Row: {
          exception_id: string
          note: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          exception_id: string
          note?: string
          owner_id: string
        }
        Update: {
          exception_id?: string
          note?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_exception_notes_exception_id_fkey"
            columns: ["exception_id"]
            isOneToOne: true
            referencedRelation: "schedule_exceptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_exception_notes_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_exceptions: {
        Row: {
          action: string
          class_id: string | null
          class_slot_id: string | null
          created_at: string
          group_id: string | null
          id: string
          new_date: string | null
          new_end: string | null
          new_start: string | null
          original_date: string
          owner_id: string
          public_reason: string
          reason_visible: boolean
          request_id: string
          revision: number
          source_id: string
          source_kind: string
          state: string
          updated_at: string
          visible_to_students: boolean
        }
        ComputedFields: never
        Insert: {
          action: string
          class_id?: string | null
          class_slot_id?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          new_date?: string | null
          new_end?: string | null
          new_start?: string | null
          original_date: string
          owner_id: string
          public_reason?: string
          reason_visible?: boolean
          request_id: string
          revision?: number
          source_id: string
          source_kind: string
          state?: string
          updated_at?: string
          visible_to_students?: boolean
        }
        Update: {
          action?: string
          class_id?: string | null
          class_slot_id?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          new_date?: string | null
          new_end?: string | null
          new_start?: string | null
          original_date?: string
          owner_id?: string
          public_reason?: string
          reason_visible?: boolean
          request_id?: string
          revision?: number
          source_id?: string
          source_kind?: string
          state?: string
          updated_at?: string
          visible_to_students?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "schedule_exceptions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_exceptions_class_slot_id_fkey"
            columns: ["class_slot_id"]
            isOneToOne: false
            referencedRelation: "class_schedule_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_exceptions_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "subject_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_exceptions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_plan_occurrence_links: {
        Row: {
          anchor: NonNullable<Json>
          effective_date: string | null
          effective_end: string | null
          effective_start: string | null
          exception_id: string
          id: string
          owner_id: string
          plan_id: string
          revision: number
          state: string
        }
        ComputedFields: never
        Insert: {
          anchor: NonNullable<Json>
          effective_date?: string | null
          effective_end?: string | null
          effective_start?: string | null
          exception_id: string
          id?: string
          owner_id: string
          plan_id: string
          revision?: number
          state: string
        }
        Update: {
          anchor?: NonNullable<Json>
          effective_date?: string | null
          effective_end?: string | null
          effective_start?: string | null
          exception_id?: string
          id?: string
          owner_id?: string
          plan_id?: string
          revision?: number
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_plan_occurrence_links_exception_id_fkey"
            columns: ["exception_id"]
            isOneToOne: false
            referencedRelation: "schedule_exceptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_plan_occurrence_links_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_plan_occurrence_links_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "lesson_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      school_calendar_event_attendees: {
        Row: {
          created_at: string
          event_id: string
          id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          teacher_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_calendar_event_attendees_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "school_calendar_events"
            referencedColumns: ["id"]
          },
        ]
      }
      school_calendar_event_dismissals: {
        Row: {
          dismissed_at: string
          event_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dismissed_at?: string
          event_id: string
          id?: string
          user_id: string
        }
        Update: {
          dismissed_at?: string
          event_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_calendar_event_dismissals_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "school_calendar_events"
            referencedColumns: ["id"]
          },
        ]
      }
      school_calendar_events: {
        Row: {
          all_day: boolean
          color: string | null
          created_at: string
          created_by: string
          description: string | null
          dismissed_for_all_at: string | null
          dismissed_for_all_by: string | null
          end_time: string
          id: string
          location: string | null
          recurrence_group_id: string | null
          recurrence_rule: string | null
          reminder_minutes: number[]
          school_id: string
          start_time: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          color?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          dismissed_for_all_at?: string | null
          dismissed_for_all_by?: string | null
          end_time: string
          id?: string
          location?: string | null
          recurrence_group_id?: string | null
          recurrence_rule?: string | null
          reminder_minutes?: number[]
          school_id: string
          start_time: string
          title: string
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          color?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          dismissed_for_all_at?: string | null
          dismissed_for_all_by?: string | null
          end_time?: string
          id?: string
          location?: string | null
          recurrence_group_id?: string | null
          recurrence_rule?: string | null
          reminder_minutes?: number[]
          school_id?: string
          start_time?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_calendar_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_calendar_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      school_curriculum_documents: {
        Row: {
          content: string | null
          created_at: string
          field_of_study: string
          file_name: string | null
          file_url: string | null
          id: string
          school_id: string
          title: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          field_of_study?: string
          file_name?: string | null
          file_url?: string | null
          id?: string
          school_id: string
          title?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          content?: string | null
          created_at?: string
          field_of_study?: string
          file_name?: string | null
          file_url?: string | null
          id?: string
          school_id?: string
          title?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_curriculum_documents_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_curriculum_documents_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      school_join_requests: {
        Row: {
          created_at: string
          id: string
          message: string | null
          resolved_at: string | null
          resolved_by: string | null
          school_name_text: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          school_name_text: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          school_name_text?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_join_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      school_leadership_delegates: {
        Row: {
          created_at: string
          granted_by: string | null
          id: string
          school_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          id?: string
          school_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          id?: string
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_leadership_delegates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_leadership_delegates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      school_license_reminders: {
        Row: {
          created_at: string
          id: string
          license_id: string
          sent_at: string
          threshold_days: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          license_id: string
          sent_at?: string
          threshold_days: number
        }
        Update: {
          created_at?: string
          id?: string
          license_id?: string
          sent_at?: string
          threshold_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "school_license_reminders_license_id_fkey"
            columns: ["license_id"]
            isOneToOne: false
            referencedRelation: "school_licenses"
            referencedColumns: ["id"]
          },
        ]
      }
      school_licenses: {
        Row: {
          admin_notes: string | null
          billing_cycle: string | null
          contract_years: number | null
          created_at: string
          expires_at: string | null
          id: string
          is_paid: boolean
          paid_at: string | null
          plan: string
          school_id: string
          seats_students: number | null
          seats_teachers: number | null
          starts_at: string
          status: string
          trial_duration_days: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          billing_cycle?: string | null
          contract_years?: number | null
          created_at?: string
          expires_at?: string | null
          id?: string
          is_paid?: boolean
          paid_at?: string | null
          plan?: string
          school_id: string
          seats_students?: number | null
          seats_teachers?: number | null
          starts_at?: string
          status?: string
          trial_duration_days?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          admin_notes?: string | null
          billing_cycle?: string | null
          contract_years?: number | null
          created_at?: string
          expires_at?: string | null
          id?: string
          is_paid?: boolean
          paid_at?: string | null
          plan?: string
          school_id?: string
          seats_students?: number | null
          seats_teachers?: number | null
          starts_at?: string
          status?: string
          trial_duration_days?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_licenses_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_licenses_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_licenses_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      school_meeting_acknowledgments: {
        Row: {
          acknowledged_at: string
          id: string
          meeting_id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string
          id?: string
          meeting_id: string
          teacher_id: string
        }
        Update: {
          acknowledged_at?: string
          id?: string
          meeting_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_meeting_acknowledgments_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "school_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      school_meeting_attendees: {
        Row: {
          attended: boolean
          created_at: string
          id: string
          meeting_id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          attended?: boolean
          created_at?: string
          id?: string
          meeting_id: string
          teacher_id: string
        }
        Update: {
          attended?: boolean
          created_at?: string
          id?: string
          meeting_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_meeting_attendees_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "school_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      school_meeting_tasks: {
        Row: {
          assigned_to: string
          created_at: string
          due_date: string | null
          id: string
          meeting_id: string
          task: string
          todo_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to: string
          created_at?: string
          due_date?: string | null
          id?: string
          meeting_id: string
          task: string
          todo_id?: string | null
        }
        Update: {
          assigned_to?: string
          created_at?: string
          due_date?: string | null
          id?: string
          meeting_id?: string
          task?: string
          todo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_meeting_tasks_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "school_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      school_meetings: {
        Row: {
          author_id: string
          content: string | null
          created_at: string
          id: string
          meeting_date: string
          school_id: string
          title: string
          type: Database["public"]["Enums"]["school_meeting_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content?: string | null
          created_at?: string
          id?: string
          meeting_date?: string
          school_id: string
          title: string
          type?: Database["public"]["Enums"]["school_meeting_type"]
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string | null
          created_at?: string
          id?: string
          meeting_date?: string
          school_id?: string
          title?: string
          type?: Database["public"]["Enums"]["school_meeting_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_meetings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_meetings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      school_modules: {
        Row: {
          active_from: string | null
          active_to: string | null
          enabled: boolean
          id: string
          module: string
          note: string | null
          school_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active_from?: string | null
          active_to?: string | null
          enabled?: boolean
          id?: string
          module: string
          note?: string | null
          school_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active_from?: string | null
          active_to?: string | null
          enabled?: boolean
          id?: string
          module?: string
          note?: string | null
          school_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_modules_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_modules_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_modules_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      school_resources: {
        Row: {
          buffer_minutes: number
          building: string | null
          condition_status: string
          created_at: string
          created_by: string | null
          description: string | null
          floor: string | null
          id: string
          is_active: boolean
          location_note: string | null
          name: string
          photo_url: string | null
          requires_approval: boolean
          room_number: string | null
          school_id: string
          total_quantity: number
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buffer_minutes?: number
          building?: string | null
          condition_status?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          floor?: string | null
          id?: string
          is_active?: boolean
          location_note?: string | null
          name: string
          photo_url?: string | null
          requires_approval?: boolean
          room_number?: string | null
          school_id: string
          total_quantity?: number
          type: string
          updated_at?: string
        }
        Update: {
          buffer_minutes?: number
          building?: string | null
          condition_status?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          floor?: string | null
          id?: string
          is_active?: boolean
          location_note?: string | null
          name?: string
          photo_url?: string | null
          requires_approval?: boolean
          room_number?: string | null
          school_id?: string
          total_quantity?: number
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_resources_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_resources_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      school_staff_roles: {
        Row: {
          class_id: string | null
          created_at: string
          field_key: string | null
          granted_by: string | null
          id: string
          role_kind: string
          school_id: string
          user_id: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          created_at?: string
          field_key?: string | null
          granted_by?: string | null
          id?: string
          role_kind: string
          school_id: string
          user_id: string
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          class_id?: string | null
          created_at?: string
          field_key?: string | null
          granted_by?: string | null
          id?: string
          role_kind?: string
          school_id?: string
          user_id?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_staff_roles_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_staff_roles_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_staff_roles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_staff_roles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_staff_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          allows_teacher_creators: boolean
          created_at: string
          created_by: string | null
          creator_payout_recipient: string
          custom_logo_url: string | null
          custom_primary_color: string | null
          custom_welcome_text: string | null
          id: string
          is_demo: boolean
          league_enabled: boolean
          league_name_mode: string
          name: string
          registration_code: string
          subdomain: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allows_teacher_creators?: boolean
          created_at?: string
          created_by?: string | null
          creator_payout_recipient?: string
          custom_logo_url?: string | null
          custom_primary_color?: string | null
          custom_welcome_text?: string | null
          id?: string
          is_demo?: boolean
          league_enabled?: boolean
          league_name_mode?: string
          name: string
          registration_code?: string
          subdomain?: string | null
          updated_at?: string
        }
        Update: {
          allows_teacher_creators?: boolean
          created_at?: string
          created_by?: string | null
          creator_payout_recipient?: string
          custom_logo_url?: string | null
          custom_primary_color?: string | null
          custom_welcome_text?: string | null
          id?: string
          is_demo?: boolean
          league_enabled?: boolean
          league_name_mode?: string
          name?: string
          registration_code?: string
          subdomain?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      section_links: {
        Row: {
          created_at: string
          id: string
          label: string
          section_name: string
          sort_order: number
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          section_name: string
          sort_order?: number
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          section_name?: string
          sort_order?: number
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      staff_calendar_events: {
        Row: {
          all_day: boolean
          color: string | null
          created_at: string
          created_by: string
          description: string | null
          end_time: string | null
          id: string
          location: string | null
          recurrence_group_id: string | null
          recurrence_rule: string | null
          reminder_minutes: number[] | null
          start_time: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          color?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          end_time?: string | null
          id?: string
          location?: string | null
          recurrence_group_id?: string | null
          recurrence_rule?: string | null
          reminder_minutes?: number[] | null
          start_time: string
          title: string
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          color?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          end_time?: string | null
          id?: string
          location?: string | null
          recurrence_group_id?: string | null
          recurrence_rule?: string | null
          reminder_minutes?: number[] | null
          start_time?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_calendar_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_calendar_notes: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          note_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content?: string
          created_at?: string
          id?: string
          note_date: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          note_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_calendar_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_event_attendees: {
        Row: {
          created_at: string
          event_id: string
          id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          profile_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_event_attendees_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "staff_calendar_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_event_attendees_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_event_reminder_log: {
        Row: {
          event_id: string
          id: string
          minutes_before: number
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          id?: string
          minutes_before: number
          sent_at?: string
        }
        Update: {
          event_id?: string
          id?: string
          minutes_before?: number
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_event_reminder_log_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "staff_calendar_events"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_members: {
        Row: {
          active: boolean
          calendar_feed_token: string | null
          created_at: string
          hired_at: string | null
          id: string
          initials: string | null
          phone: string | null
          position: string | null
          private_email: string | null
          profile_id: string
          work_email: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          calendar_feed_token?: string | null
          created_at?: string
          hired_at?: string | null
          id?: string
          initials?: string | null
          phone?: string | null
          position?: string | null
          private_email?: string | null
          profile_id: string
          work_email?: string | null
        }
        Update: {
          active?: boolean
          calendar_feed_token?: string | null
          created_at?: string
          hired_at?: string | null
          id?: string
          initials?: string | null
          phone?: string | null
          position?: string | null
          private_email?: string | null
          profile_id?: string
          work_email?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_permissions: {
        Row: {
          can_edit: boolean
          can_view: boolean
          created_at: string
          id: string
          module: string
          staff_member_id: string
        }
        ComputedFields: never
        Insert: {
          can_edit?: boolean
          can_view?: boolean
          created_at?: string
          id?: string
          module: string
          staff_member_id: string
        }
        Update: {
          can_edit?: boolean
          can_view?: boolean
          created_at?: string
          id?: string
          module?: string
          staff_member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_permissions_staff_member_id_fkey"
            columns: ["staff_member_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_task_subitems: {
        Row: {
          created_at: string
          id: string
          is_done: boolean
          sort_order: number
          task_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_done?: boolean
          sort_order?: number
          task_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_done?: boolean
          sort_order?: number
          task_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_task_subitems_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "staff_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_tasks: {
        Row: {
          assigned_by: string
          assigned_to: string
          color: string | null
          completed_at: string | null
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          priority: string
          related_organization_id: string | null
          related_user_id: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_by: string
          assigned_to: string
          color?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string
          related_organization_id?: string | null
          related_user_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_by?: string
          assigned_to?: string
          color?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string
          related_organization_id?: string | null
          related_user_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_tasks_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_tasks_related_organization_id_fkey"
            columns: ["related_organization_id"]
            isOneToOne: false
            referencedRelation: "crm_organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_tasks_related_user_id_fkey"
            columns: ["related_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_activity_results: {
        Row: {
          activity_index: number
          activity_type: string
          answers: Json | null
          completed_at: string
          id: string
          lesson_id: string | null
          max_score: number
          score: number
          source_game_session_id: string | null
          source_lesson_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_index?: number
          activity_type?: string
          answers?: Json | null
          completed_at?: string
          id?: string
          lesson_id?: string | null
          max_score?: number
          score?: number
          source_game_session_id?: string | null
          source_lesson_id?: string | null
          user_id: string
        }
        Update: {
          activity_index?: number
          activity_type?: string
          answers?: Json | null
          completed_at?: string
          id?: string
          lesson_id?: string | null
          max_score?: number
          score?: number
          source_game_session_id?: string | null
          source_lesson_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_activity_results_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "textbook_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_activity_results_source_game_session_id_fkey"
            columns: ["source_game_session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_activity_results_source_game_session_id_fkey"
            columns: ["source_game_session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions_player_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_activity_results_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_alerts: {
        Row: {
          alert_type: string
          class_id: string | null
          context: string | null
          created_at: string
          detail: string
          id: string
          resolved: boolean
          resolved_at: string | null
          resolved_by: string | null
          student_id: string
          teacher_id: string | null
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          class_id?: string | null
          context?: string | null
          created_at?: string
          detail: string
          id?: string
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          student_id: string
          teacher_id?: string | null
        }
        Update: {
          alert_type?: string
          class_id?: string | null
          context?: string | null
          created_at?: string
          detail?: string
          id?: string
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          student_id?: string
          teacher_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_alerts_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      student_avatars: {
        Row: {
          avatar_slug: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_slug?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          avatar_slug?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      student_badges: {
        Row: {
          badge_slug: string
          earned_at: string
          id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          badge_slug: string
          earned_at?: string
          id?: string
          student_id: string
        }
        Update: {
          badge_slug?: string
          earned_at?: string
          id?: string
          student_id?: string
        }
        Relationships: []
      }
      student_book_pages: {
        Row: {
          book_id: string
          created_at: string
          id: string
          image_url: string | null
          sort_order: number
          text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          created_at?: string
          id?: string
          image_url?: string | null
          sort_order?: number
          text?: string | null
          updated_at?: string
        }
        Update: {
          book_id?: string
          created_at?: string
          id?: string
          image_url?: string | null
          sort_order?: number
          text?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_book_pages_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "student_books"
            referencedColumns: ["id"]
          },
        ]
      }
      student_books: {
        Row: {
          cover_image_url: string | null
          created_at: string
          id: string
          published: boolean
          student_id: string
          subject: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_image_url?: string | null
          created_at?: string
          id?: string
          published?: boolean
          student_id: string
          subject?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string
          id?: string
          published?: boolean
          student_id?: string
          subject?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_books_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_course_badges: {
        Row: {
          earned_at: string
          id: string
          student_id: string
          textbook_id: string
          textbook_title: string
        }
        ComputedFields: never
        Insert: {
          earned_at?: string
          id?: string
          student_id: string
          textbook_id: string
          textbook_title?: string
        }
        Update: {
          earned_at?: string
          id?: string
          student_id?: string
          textbook_id?: string
          textbook_title?: string
        }
        Relationships: []
      }
      student_lesson_completions: {
        Row: {
          completed_at: string
          id: string
          lesson_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          id?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          id?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_lesson_completions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "textbook_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_lesson_completions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_lesson_mastery: {
        Row: {
          id: string
          lesson_id: string
          mastered_at: string | null
          mastery_percent: number
          sessions_count: number
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          lesson_id: string
          mastered_at?: string | null
          mastery_percent?: number
          sessions_count?: number
          student_id: string
          updated_at?: string
        }
        Update: {
          id?: string
          lesson_id?: string
          mastered_at?: string | null
          mastery_percent?: number
          sessions_count?: number
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_lesson_mastery_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "textbook_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_lesson_mastery_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_portfolio_comments: {
        Row: {
          ai_generated: boolean
          ai_modified_at: string | null
          author_id: string
          body: string
          created_at: string
          id: string
          item_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean
          ai_modified_at?: string | null
          author_id: string
          body: string
          created_at?: string
          id?: string
          item_id: string
          updated_at?: string
        }
        Update: {
          ai_generated?: boolean
          ai_modified_at?: string | null
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          item_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_portfolio_comments_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "student_portfolio_items"
            referencedColumns: ["id"]
          },
        ]
      }
      student_portfolio_files: {
        Row: {
          created_at: string
          file_name: string
          file_type: string
          file_url: string
          id: string
          portfolio_item_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_type?: string
          file_url: string
          id?: string
          portfolio_item_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          file_name?: string
          file_type?: string
          file_url?: string
          id?: string
          portfolio_item_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "student_portfolio_files_portfolio_item_id_fkey"
            columns: ["portfolio_item_id"]
            isOneToOne: false
            referencedRelation: "student_portfolio_items"
            referencedColumns: ["id"]
          },
        ]
      }
      student_portfolio_items: {
        Row: {
          attachment_url: string | null
          content_json: NonNullable<Json>
          created_at: string
          description: string | null
          id: string
          source_assignment_id: string | null
          source_type: string
          student_id: string
          subject: string | null
          title: string
          type: string
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          attachment_url?: string | null
          content_json?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          source_assignment_id?: string | null
          source_type?: string
          student_id: string
          subject?: string | null
          title: string
          type?: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          attachment_url?: string | null
          content_json?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          source_assignment_id?: string | null
          source_type?: string
          student_id?: string
          subject?: string | null
          title?: string
          type?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_portfolio_items_source_assignment_id_fkey"
            columns: ["source_assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      student_practice_field_history: {
        Row: {
          changed_at: string
          changed_by: string
          class_id: string
          id: string
          new_field: string
          old_field: string | null
          school_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by: string
          class_id: string
          id?: string
          new_field: string
          old_field?: string | null
          school_id: string
          student_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string
          class_id?: string
          id?: string
          new_field?: string
          old_field?: string | null
          school_id?: string
          student_id?: string
        }
        Relationships: []
      }
      student_practice_fields: {
        Row: {
          assigned_at: string
          assigned_by: string
          class_id: string
          field_key: string
          school_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by: string
          class_id: string
          field_key: string
          school_id: string
          student_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          class_id?: string
          field_key?: string
          school_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_practice_fields_class_id_field_key_fkey"
            columns: ["class_id", "field_key"]
            isOneToOne: false
            referencedRelation: "class_practice_fields"
            referencedColumns: ["class_id", "field_key"]
          },
        ]
      }
      student_practice_overrides: {
        Row: {
          class_id: string
          created_at: string
          created_by: string | null
          id: string
          mode: string
          note: string | null
          school_id: string
          student_id: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          mode: string
          note?: string | null
          school_id: string
          student_id: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          class_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          mode?: string
          note?: string | null
          school_id?: string
          student_id?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_practice_overrides_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_practice_overrides_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_practice_overrides_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_practice_overrides_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_practice_overrides_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_practice_recommendations: {
        Row: {
          generated_at: string
          id: string
          lesson_id: string | null
          recommendation: string
          student_id: string
          weak_topics: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          generated_at?: string
          id?: string
          lesson_id?: string | null
          recommendation?: string
          student_id: string
          weak_topics?: NonNullable<Json>
        }
        Update: {
          generated_at?: string
          id?: string
          lesson_id?: string | null
          recommendation?: string
          student_id?: string
          weak_topics?: NonNullable<Json>
        }
        Relationships: []
      }
      student_practice_sessions: {
        Row: {
          ai_generated: boolean
          ai_modified_at: string | null
          answers_json: Json | null
          created_at: string
          duration_min: number | null
          id: string
          lesson_id: string | null
          method_id: string
          score: number | null
          student_id: string
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean
          ai_modified_at?: string | null
          answers_json?: Json | null
          created_at?: string
          duration_min?: number | null
          id?: string
          lesson_id?: string | null
          method_id: string
          score?: number | null
          student_id: string
        }
        Update: {
          ai_generated?: boolean
          ai_modified_at?: string | null
          answers_json?: Json | null
          created_at?: string
          duration_min?: number | null
          id?: string
          lesson_id?: string | null
          method_id?: string
          score?: number | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_practice_sessions_method_id_fkey"
            columns: ["method_id"]
            isOneToOne: false
            referencedRelation: "study_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      student_preferred_methods: {
        Row: {
          created_at: string
          method_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          method_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          method_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_preferred_methods_method_id_fkey"
            columns: ["method_id"]
            isOneToOne: false
            referencedRelation: "study_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      student_worksheet_work: {
        Row: {
          answers: NonNullable<Json>
          assignment_id: string | null
          created_at: string
          id: string
          max_score: number | null
          score: number | null
          status: string
          student_id: string
          submitted_at: string | null
          updated_at: string
          variant_id: string
          worksheet_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          assignment_id?: string | null
          created_at?: string
          id?: string
          max_score?: number | null
          score?: number | null
          status?: string
          student_id: string
          submitted_at?: string | null
          updated_at?: string
          variant_id?: string
          worksheet_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          assignment_id?: string | null
          created_at?: string
          id?: string
          max_score?: number | null
          score?: number | null
          status?: string
          student_id?: string
          submitted_at?: string | null
          updated_at?: string
          variant_id?: string
          worksheet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_worksheet_work_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_worksheet_work_worksheet_id_fkey"
            columns: ["worksheet_id"]
            isOneToOne: false
            referencedRelation: "worksheets"
            referencedColumns: ["id"]
          },
        ]
      }
      student_xp: {
        Row: {
          last_activity_date: string | null
          level: number
          streak_days: number
          student_id: string
          total_xp: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          last_activity_date?: string | null
          level?: number
          streak_days?: number
          student_id: string
          total_xp?: number
          updated_at?: string
        }
        Update: {
          last_activity_date?: string | null
          level?: number
          streak_days?: number
          student_id?: string
          total_xp?: number
          updated_at?: string
        }
        Relationships: []
      }
      study_methods: {
        Row: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          name: string
          slug: string
          steps_json: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          slug: string
          steps_json?: Json | null
        }
        Update: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          slug?: string
          steps_json?: Json | null
        }
        Relationships: []
      }
      subject_group_members: {
        Row: {
          created_at: string
          group_id: string
          id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          student_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subject_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "subject_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_group_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subject_group_textbooks: {
        Row: {
          created_at: string
          id: string
          is_primary: boolean
          subject_group_id: string
          subject_id: string | null
          textbook_id: string
          textbook_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_primary?: boolean
          subject_group_id: string
          subject_id?: string | null
          textbook_id: string
          textbook_type?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_primary?: boolean
          subject_group_id?: string
          subject_id?: string | null
          textbook_id?: string
          textbook_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "subject_group_textbooks_subject_group_id_fkey"
            columns: ["subject_group_id"]
            isOneToOne: false
            referencedRelation: "subject_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_group_textbooks_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      subject_groups: {
        Row: {
          archived: boolean
          created_at: string
          created_by: string
          id: string
          is_demo_seed: boolean
          name: string
          school_year: string
          subject_id: string
          textbook_id: string | null
          textbook_type: string | null
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          created_by: string
          id?: string
          is_demo_seed?: boolean
          name: string
          school_year?: string
          subject_id: string
          textbook_id?: string | null
          textbook_type?: string | null
        }
        Update: {
          archived?: boolean
          created_at?: string
          created_by?: string
          id?: string
          is_demo_seed?: boolean
          name?: string
          school_year?: string
          subject_id?: string
          textbook_id?: string | null
          textbook_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subject_groups_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_groups_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          abbreviation: string | null
          archived: boolean
          color: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          school_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abbreviation?: string | null
          archived?: boolean
          color?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          school_id?: string | null
          updated_at?: string
        }
        Update: {
          abbreviation?: string | null
          archived?: boolean
          color?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          school_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subjects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subjects_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subjects_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools_public"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_curriculum_plans: {
        Row: {
          class_id: string | null
          content: string | null
          content_blocks: Json | null
          created_at: string
          file_name: string | null
          file_url: string | null
          group_id: string | null
          id: string
          source_school_curriculum_id: string | null
          subject: string
          subject_id: string | null
          teacher_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          content?: string | null
          content_blocks?: Json | null
          created_at?: string
          file_name?: string | null
          file_url?: string | null
          group_id?: string | null
          id?: string
          source_school_curriculum_id?: string | null
          subject: string
          subject_id?: string | null
          teacher_id: string
          title?: string
          updated_at?: string
        }
        Update: {
          class_id?: string | null
          content?: string | null
          content_blocks?: Json | null
          created_at?: string
          file_name?: string | null
          file_url?: string | null
          group_id?: string | null
          id?: string
          source_school_curriculum_id?: string | null
          subject?: string
          subject_id?: string | null
          teacher_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_curriculum_plans_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_curriculum_plans_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "subject_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_curriculum_plans_source_school_curriculum_id_fkey"
            columns: ["source_school_curriculum_id"]
            isOneToOne: false
            referencedRelation: "school_curriculum_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_curriculum_plans_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_curriculum_plans_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_game_templates: {
        Row: {
          activity_data: NonNullable<Json>
          background_url: string | null
          catalog_lesson_id: string | null
          created_at: string
          curriculum_topic_id: string | null
          default_game_mode: string
          default_team_count: number
          default_team_mode: string
          demo_pair_id: string | null
          demo_seed_key: string | null
          description: string | null
          id: string
          purpose: string | null
          subject: string | null
          teacher_id: string
          team_scoring: string
          textbook_lesson_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_data?: NonNullable<Json>
          background_url?: string | null
          catalog_lesson_id?: string | null
          created_at?: string
          curriculum_topic_id?: string | null
          default_game_mode?: string
          default_team_count?: number
          default_team_mode?: string
          demo_pair_id?: string | null
          demo_seed_key?: string | null
          description?: string | null
          id?: string
          purpose?: string | null
          subject?: string | null
          teacher_id: string
          team_scoring?: string
          textbook_lesson_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          activity_data?: NonNullable<Json>
          background_url?: string | null
          catalog_lesson_id?: string | null
          created_at?: string
          curriculum_topic_id?: string | null
          default_game_mode?: string
          default_team_count?: number
          default_team_mode?: string
          demo_pair_id?: string | null
          demo_seed_key?: string | null
          description?: string | null
          id?: string
          purpose?: string | null
          subject?: string | null
          teacher_id?: string
          team_scoring?: string
          textbook_lesson_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_game_templates_catalog_lesson_id_fkey"
            columns: ["catalog_lesson_id"]
            isOneToOne: false
            referencedRelation: "textbook_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_game_templates_curriculum_topic_id_fkey"
            columns: ["curriculum_topic_id"]
            isOneToOne: false
            referencedRelation: "curriculum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_game_templates_demo_pair_id_fkey"
            columns: ["demo_pair_id"]
            isOneToOne: false
            referencedRelation: "demo_pairs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_game_templates_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_game_templates_textbook_lesson_id_fkey"
            columns: ["textbook_lesson_id"]
            isOneToOne: false
            referencedRelation: "teacher_textbook_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_lesson_completions: {
        Row: {
          completed_at: string
          id: string
          lesson_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          id?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          id?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_lesson_completions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "teacher_textbook_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_media: {
        Row: {
          created_at: string
          filename: string
          id: string
          mime_type: string
          size_bytes: number
          storage_path: string
          tags: string[]
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filename: string
          id?: string
          mime_type: string
          size_bytes?: number
          storage_path: string
          tags?: string[]
          teacher_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          filename?: string
          id?: string
          mime_type?: string
          size_bytes?: number
          storage_path?: string
          tags?: string[]
          teacher_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      teacher_presentations: {
        Row: {
          created_at: string
          id: string
          is_demo_seed: boolean
          lesson_id: string | null
          slides: NonNullable<Json>
          source_lesson_id: string | null
          source_lesson_type: string | null
          teacher_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_demo_seed?: boolean
          lesson_id?: string | null
          slides?: NonNullable<Json>
          source_lesson_id?: string | null
          source_lesson_type?: string | null
          teacher_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_demo_seed?: boolean
          lesson_id?: string | null
          slides?: NonNullable<Json>
          source_lesson_id?: string | null
          source_lesson_type?: string | null
          teacher_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_presentations_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "teacher_textbook_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_schedules: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      teacher_team_presets: {
        Row: {
          id: string
          source_id: string
          source_kind: string
          teacher_id: string
          teams: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          source_id: string
          source_kind: string
          teacher_id?: string
          teams?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          id?: string
          source_id?: string
          source_kind?: string
          teacher_id?: string
          teams?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      teacher_textbook_enrollments: {
        Row: {
          enrolled_at: string
          id: string
          student_id: string
          textbook_id: string
        }
        ComputedFields: never
        Insert: {
          enrolled_at?: string
          id?: string
          student_id: string
          textbook_id: string
        }
        Update: {
          enrolled_at?: string
          id?: string
          student_id?: string
          textbook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_textbook_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_textbook_enrollments_textbook_id_fkey"
            columns: ["textbook_id"]
            isOneToOne: false
            referencedRelation: "teacher_textbooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_textbook_enrollments_textbook_id_fkey"
            columns: ["textbook_id"]
            isOneToOne: false
            referencedRelation: "textbook_marketplace_stats"
            referencedColumns: ["textbook_id"]
          },
        ]
      }
      teacher_textbook_lessons: {
        Row: {
          blocks: NonNullable<Json>
          created_at: string
          hero_image_url: string | null
          id: string
          presentation_slides: Json | null
          require_activities: boolean
          scheduled_publish_at: string | null
          sort_order: number
          status: string
          textbook_id: string
          theme_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocks?: NonNullable<Json>
          created_at?: string
          hero_image_url?: string | null
          id?: string
          presentation_slides?: Json | null
          require_activities?: boolean
          scheduled_publish_at?: string | null
          sort_order?: number
          status?: string
          textbook_id: string
          theme_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          blocks?: NonNullable<Json>
          created_at?: string
          hero_image_url?: string | null
          id?: string
          presentation_slides?: Json | null
          require_activities?: boolean
          scheduled_publish_at?: string | null
          sort_order?: number
          status?: string
          textbook_id?: string
          theme_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_textbook_lessons_textbook_id_fkey"
            columns: ["textbook_id"]
            isOneToOne: false
            referencedRelation: "teacher_textbooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_textbook_lessons_textbook_id_fkey"
            columns: ["textbook_id"]
            isOneToOne: false
            referencedRelation: "textbook_marketplace_stats"
            referencedColumns: ["textbook_id"]
          },
        ]
      }
      teacher_textbooks: {
        Row: {
          access_code: string
          archived: boolean
          commission_rate_locked: number | null
          copied_from_textbook_id: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          description: string
          difficulty_level: string | null
          grade_level: string[] | null
          id: string
          is_demo_seed: boolean
          is_for_sale: boolean
          is_system: boolean
          language: string
          order_index: number
          price: number | null
          school_type: string[] | null
          subject: string
          subject_id: string | null
          teacher_id: string
          title: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          access_code: string
          archived?: boolean
          commission_rate_locked?: number | null
          copied_from_textbook_id?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string
          difficulty_level?: string | null
          grade_level?: string[] | null
          id?: string
          is_demo_seed?: boolean
          is_for_sale?: boolean
          is_system?: boolean
          language?: string
          order_index?: number
          price?: number | null
          school_type?: string[] | null
          subject?: string
          subject_id?: string | null
          teacher_id: string
          title: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          access_code?: string
          archived?: boolean
          commission_rate_locked?: number | null
          copied_from_textbook_id?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string
          difficulty_level?: string | null
          grade_level?: string[] | null
          id?: string
          is_demo_seed?: boolean
          is_for_sale?: boolean
          is_system?: boolean
          language?: string
          order_index?: number
          price?: number | null
          school_type?: string[] | null
          subject?: string
          subject_id?: string | null
          teacher_id?: string
          title?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_textbooks_copied_from_textbook_id_fkey"
            columns: ["copied_from_textbook_id"]
            isOneToOne: false
            referencedRelation: "teacher_textbooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_textbooks_copied_from_textbook_id_fkey"
            columns: ["copied_from_textbook_id"]
            isOneToOne: false
            referencedRelation: "textbook_marketplace_stats"
            referencedColumns: ["textbook_id"]
          },
          {
            foreignKeyName: "teacher_textbooks_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_textbooks_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_textbooks_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teaching_unit_collaborators: {
        Row: {
          class_id: string | null
          created_at: string
          group_id: string | null
          id: string
          invited_by: string
          invited_teacher_id: string
          subject_id: string
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          invited_by: string
          invited_teacher_id: string
          subject_id: string
        }
        Update: {
          class_id?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          invited_by?: string
          invited_teacher_id?: string
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teaching_unit_collaborators_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teaching_unit_collaborators_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "subject_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teaching_unit_collaborators_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      terms_acceptances: {
        Row: {
          accepted_at: string
          id: string
          terms_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: string
          terms_version: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          id?: string
          terms_version?: string
          user_id?: string
        }
        Relationships: []
      }
      test_sessions: {
        Row: {
          assignment_id: string
          attempt_id: string | null
          created_at: string
          ended_at: string | null
          id: string
          left_test: boolean
          started_at: string
          student_id: string
          updated_at: string
          violation_count: number
          violations_json: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          attempt_id?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          left_test?: boolean
          started_at?: string
          student_id: string
          updated_at?: string
          violation_count?: number
          violations_json?: NonNullable<Json>
        }
        Update: {
          assignment_id?: string
          attempt_id?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          left_test?: boolean
          started_at?: string
          student_id?: string
          updated_at?: string
          violation_count?: number
          violations_json?: NonNullable<Json>
        }
        Relationships: []
      }
      textbook_grades: {
        Row: {
          created_at: string | null
          grade_number: number
          id: string
          label: string
          sort_order: number | null
          subject_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          grade_number: number
          id?: string
          label: string
          sort_order?: number | null
          subject_id: string
        }
        Update: {
          created_at?: string | null
          grade_number?: number
          id?: string
          label?: string
          sort_order?: number | null
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "textbook_grades_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "textbook_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      textbook_lessons: {
        Row: {
          blocks: NonNullable<Json>
          created_at: string
          hero_image_url: string | null
          id: string
          is_demo_seed: boolean
          presentation_slides: Json | null
          require_activities: boolean
          scheduled_publish_at: string | null
          sort_order: number
          status: string
          theme_id: string | null
          title: string
          topic_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocks?: NonNullable<Json>
          created_at?: string
          hero_image_url?: string | null
          id?: string
          is_demo_seed?: boolean
          presentation_slides?: Json | null
          require_activities?: boolean
          scheduled_publish_at?: string | null
          sort_order?: number
          status?: string
          theme_id?: string | null
          title: string
          topic_id: string
          updated_at?: string
        }
        Update: {
          blocks?: NonNullable<Json>
          created_at?: string
          hero_image_url?: string | null
          id?: string
          is_demo_seed?: boolean
          presentation_slides?: Json | null
          require_activities?: boolean
          scheduled_publish_at?: string | null
          sort_order?: number
          status?: string
          theme_id?: string | null
          title?: string
          topic_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "textbook_lessons_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "textbook_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      textbook_subjects: {
        Row: {
          abbreviation: string | null
          active: boolean | null
          color: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          label: string
          slug: string
          sort_order: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          abbreviation?: string | null
          active?: boolean | null
          color?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          label: string
          slug: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Update: {
          abbreviation?: string | null
          active?: boolean | null
          color?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          label?: string
          slug?: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "textbook_subjects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      textbook_templates: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          grade_range: unknown
          id: string
          is_public: boolean
          name: string
          structure_json: NonNullable<Json>
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          grade_range?: unknown
          id?: string
          is_public?: boolean
          name: string
          structure_json?: NonNullable<Json>
          subject?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          grade_range?: unknown
          id?: string
          is_public?: boolean
          name?: string
          structure_json?: NonNullable<Json>
          subject?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      textbook_topics: {
        Row: {
          created_at: string
          grade: number
          id: string
          sort_order: number
          subject: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grade: number
          id?: string
          sort_order?: number
          subject: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          grade?: number
          id?: string
          sort_order?: number
          subject?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      textbook_trial_activations: {
        Row: {
          expires_at: string
          id: string
          started_at: string
          teacher_id: string
          textbook_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at?: string
          id?: string
          started_at?: string
          teacher_id: string
          textbook_id: string
        }
        Update: {
          expires_at?: string
          id?: string
          started_at?: string
          teacher_id?: string
          textbook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "textbook_trial_activations_textbook_id_fkey"
            columns: ["textbook_id"]
            isOneToOne: false
            referencedRelation: "teacher_textbooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "textbook_trial_activations_textbook_id_fkey"
            columns: ["textbook_id"]
            isOneToOne: false
            referencedRelation: "textbook_marketplace_stats"
            referencedColumns: ["textbook_id"]
          },
        ]
      }
      todos: {
        Row: {
          assigned_by: string | null
          created_at: string | null
          description: string | null
          due_date: string | null
          id: string
          priority: string | null
          status: string | null
          title: string
          type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string | null
          status?: string | null
          title: string
          type?: string | null
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string | null
          status?: string | null
          title?: string
          type?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_avatar_items: {
        Row: {
          acquired_at: string
          avatar_item_id: string
          id: string
          is_favorite: boolean
          is_new: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          avatar_item_id: string
          id?: string
          is_favorite?: boolean
          is_new?: boolean
          user_id: string
        }
        Update: {
          acquired_at?: string
          avatar_item_id?: string
          id?: string
          is_favorite?: boolean
          is_new?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_avatar_items_avatar_item_id_fkey"
            columns: ["avatar_item_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_avatar_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_color_palettes: {
        Row: {
          colors: NonNullable<Json>
          created_at: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          colors?: NonNullable<Json>
          created_at?: string
          id?: string
          name: string
          user_id?: string
        }
        Update: {
          colors?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      website_assistant_faq: {
        Row: {
          answer: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          question: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          question: string
          updated_at?: string
        }
        Update: {
          answer?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          question?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "website_assistant_faq_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      website_chat_logs: {
        Row: {
          answer: string
          created_at: string
          feedback: string | null
          id: string
          question: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string
          feedback?: string | null
          id?: string
          question: string
          session_id: string
        }
        Update: {
          answer?: string
          created_at?: string
          feedback?: string | null
          id?: string
          question?: string
          session_id?: string
        }
        Relationships: []
      }
      worksheet_lessons: {
        Row: {
          added_at: string
          added_by: string | null
          id: string
          lesson_id: string
          lesson_type: string
          worksheet_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: string | null
          id?: string
          lesson_id: string
          lesson_type: string
          worksheet_id: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          id?: string
          lesson_id?: string
          lesson_type?: string
          worksheet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "worksheet_lessons_worksheet_id_fkey"
            columns: ["worksheet_id"]
            isOneToOne: false
            referencedRelation: "worksheets"
            referencedColumns: ["id"]
          },
        ]
      }
      worksheets: {
        Row: {
          ai_generated: boolean
          ai_modified_at: string | null
          commission_rate_locked: number | null
          copied_from_worksheet_id: string | null
          created_at: string
          grade_band: string
          id: string
          is_demo_seed: boolean
          is_for_sale: boolean
          price: number | null
          scheduled_publish_at: string | null
          show_in_lesson: boolean
          source_lesson_id: string | null
          source_lesson_type: string | null
          spec: NonNullable<Json>
          status: string
          subject: string
          subject_id: string | null
          teacher_id: string
          teacher_notes: string | null
          title: string
          updated_at: string
          worksheet_mode: string
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean
          ai_modified_at?: string | null
          commission_rate_locked?: number | null
          copied_from_worksheet_id?: string | null
          created_at?: string
          grade_band?: string
          id?: string
          is_demo_seed?: boolean
          is_for_sale?: boolean
          price?: number | null
          scheduled_publish_at?: string | null
          show_in_lesson?: boolean
          source_lesson_id?: string | null
          source_lesson_type?: string | null
          spec?: NonNullable<Json>
          status?: string
          subject?: string
          subject_id?: string | null
          teacher_id: string
          teacher_notes?: string | null
          title?: string
          updated_at?: string
          worksheet_mode?: string
        }
        Update: {
          ai_generated?: boolean
          ai_modified_at?: string | null
          commission_rate_locked?: number | null
          copied_from_worksheet_id?: string | null
          created_at?: string
          grade_band?: string
          id?: string
          is_demo_seed?: boolean
          is_for_sale?: boolean
          price?: number | null
          scheduled_publish_at?: string | null
          show_in_lesson?: boolean
          source_lesson_id?: string | null
          source_lesson_type?: string | null
          spec?: NonNullable<Json>
          status?: string
          subject?: string
          subject_id?: string | null
          teacher_id?: string
          teacher_notes?: string | null
          title?: string
          updated_at?: string
          worksheet_mode?: string
        }
        Relationships: [
          {
            foreignKeyName: "worksheets_copied_from_worksheet_id_fkey"
            columns: ["copied_from_worksheet_id"]
            isOneToOne: false
            referencedRelation: "worksheets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "worksheets_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      xp_events: {
        Row: {
          amount: number
          base_amount: number
          created_at: string
          day: string
          id: string
          source: string
          source_key: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          base_amount?: number
          created_at?: string
          day?: string
          id?: string
          source?: string
          source_key?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          base_amount?: number
          created_at?: string
          day?: string
          id?: string
          source?: string
          source_key?: string | null
          user_id?: string
        }
        Relationships: []
      }
      zedstart_prompts: {
        Row: {
          category: string | null
          created_at: string
          id: string
          prompt_text: string
          suggested_duration_minutes: number
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          prompt_text: string
          suggested_duration_minutes?: number
          teacher_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          prompt_text?: string
          suggested_duration_minutes?: number
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "zedstart_prompts_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      game_players_public: {
        Row: {
          created_at: string | null
          hand_raised: boolean | null
          hand_raised_at: string | null
          id: string | null
          nickname: string | null
          session_id: string | null
          student_index: number | null
          total_score: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          hand_raised?: boolean | null
          hand_raised_at?: string | null
          id?: string | null
          nickname?: string | null
          session_id?: string | null
          student_index?: number | null
          total_score?: number | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          hand_raised?: boolean | null
          hand_raised_at?: string | null
          id?: string | null
          nickname?: string | null
          session_id?: string | null
          student_index?: number | null
          total_score?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_players_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_players_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions_player_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_players_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_sessions_player_view: {
        Row: {
          activity_data_safe: Json | null
          created_at: string | null
          current_question_index: number | null
          game_code: string | null
          id: string | null
          question_started_at: string | null
          settings: Json | null
          status: string | null
          teacher_id: string | null
          teams: Json | null
          title: string | null
          updated_at: string | null
          whiteboard_data: Json | null
          zoom_state: Json | null
        }
        ComputedFields: never
        Insert: {
          activity_data_safe?: never
          created_at?: string | null
          current_question_index?: number | null
          game_code?: string | null
          id?: string | null
          question_started_at?: string | null
          settings?: Json | null
          status?: string | null
          teacher_id?: string | null
          teams?: Json | null
          title?: string | null
          updated_at?: string | null
          whiteboard_data?: Json | null
          zoom_state?: Json | null
        }
        Update: {
          activity_data_safe?: never
          created_at?: string | null
          current_question_index?: number | null
          game_code?: string | null
          id?: string | null
          question_started_at?: string | null
          settings?: Json | null
          status?: string | null
          teacher_id?: string | null
          teams?: Json | null
          title?: string | null
          updated_at?: string | null
          whiteboard_data?: Json | null
          zoom_state?: Json | null
        }
        Relationships: []
      }
      schools_public: {
        Row: {
          custom_logo_url: string | null
          custom_primary_color: string | null
          custom_welcome_text: string | null
          id: string | null
          name: string | null
          registration_code: string | null
          subdomain: string | null
        }
        ComputedFields: never
        Insert: {
          custom_logo_url?: string | null
          custom_primary_color?: string | null
          custom_welcome_text?: string | null
          id?: string | null
          name?: string | null
          registration_code?: string | null
          subdomain?: string | null
        }
        Update: {
          custom_logo_url?: string | null
          custom_primary_color?: string | null
          custom_welcome_text?: string | null
          id?: string | null
          name?: string | null
          registration_code?: string | null
          subdomain?: string | null
        }
        Relationships: []
      }
      textbook_marketplace_stats: {
        Row: {
          author: string | null
          direct_shares: number | null
          grade_level: string[] | null
          has_materials: boolean | null
          public_shares: number | null
          school_type: string[] | null
          subject: string | null
          teacher_id: string | null
          textbook_id: string | null
          title: string | null
          total_shares: number | null
          used_in_classes: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "teacher_textbooks_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _ensure_course_notebooks_for: { Args: { _uid: string }; Returns: number }
      _fanout_broadcast: { Args: { _broadcast_id: string }; Returns: number }
      _resolve_broadcast_recipients: {
        Args: {
          _b: Omit<
            Database["public"]["Tables"]["notification_broadcasts"]["Row"],
            Database["public"]["Tables"]["notification_broadcasts"]["ComputedFields"]
          >
        }
        Returns: {
          recipient_id: string
        }[]
      }
      academy_stats_by_course: {
        Args: Record<PropertyKey, never>
        Returns: {
          audience: string
          certificates_count: number
          completions_count: number
          course_id: string
          course_title: string
          enrollments_count: number
          issues_certificate: boolean
          price: number
          revenue_type: string
          students_completed: number
          teachers_completed: number
        }[]
      }
      add_xp:
        | { Args: { _amount: number; _student: string }; Returns: undefined }
        | {
            Args: {
              _amount: number
              _source: string
              _source_key: string
              _student: string
            }
            Returns: number
          }
      assignment_comments_enabled: {
        Args: { _assignment_id: string }
        Returns: boolean
      }
      assignment_is_targeted: { Args: { _aid: string }; Returns: boolean }
      calculate_all_subscription_shares: {
        Args: { _period_month: string }
        Returns: number
      }
      calculate_subscription_shares: {
        Args: { _period_month: string; _subscription_id: string }
        Returns: number
      }
      can_access_realtime_topic: {
        Args: { _topic: string; _uid: string }
        Returns: boolean
      }
      can_access_school_meeting: {
        Args: { _meeting_id: string }
        Returns: boolean
      }
      can_access_textbooks: { Args: { _user_id: string }; Returns: boolean }
      can_assign_to_target: {
        Args: {
          _class_id: string
          _group_id: string
          _subject_id: string
          _user_id: string
        }
        Returns: boolean
      }
      can_creator_sell: { Args: { _creator_id: string }; Returns: boolean }
      can_manage_credentials: {
        Args: { _profile_id: string }
        Returns: boolean
      }
      can_manage_lesson_placement: {
        Args: {
          _class_id?: string
          _lesson_id: string
          _subject_group_id?: string
          _user_id?: string
        }
        Returns: boolean
      }
      can_manage_lesson_topic_assignment: {
        Args: {
          _class_id?: string
          _subject_group_id?: string
          _user_id?: string
        }
        Returns: boolean
      }
      can_manage_reservation: {
        Args: { _reservation_id: string }
        Returns: boolean
      }
      can_manage_school_meeting: {
        Args: { _meeting_id: string }
        Returns: boolean
      }
      can_moderate_assignment_comments: {
        Args: { _assignment_id: string; _uid: string }
        Returns: boolean
      }
      can_read_assignment_material: {
        Args: { _name: string }
        Returns: boolean
      }
      can_reserve_resources: { Args: { _user_id?: string }; Returns: boolean }
      can_resolve_message_report: {
        Args: { _report: string; _user: string }
        Returns: boolean
      }
      can_see_avatar: { Args: { _owner: string }; Returns: boolean }
      can_see_targeted_assignment: {
        Args: { _aid: string; _uid: string }
        Returns: boolean
      }
      can_student_view_assigned_worksheet: {
        Args: { _uid: string; _ws: string }
        Returns: boolean
      }
      can_student_view_lesson_plan: {
        Args: { _class_id: string; _group_id: string }
        Returns: boolean
      }
      can_student_view_worksheet_in_lesson: {
        Args: { _user_id: string; _worksheet_id: string }
        Returns: boolean
      }
      can_view_class_engagement: {
        Args: { _class_id: string; _user_id: string }
        Returns: boolean
      }
      can_view_lesson_placement: {
        Args: { _placement_id: string; _user_id?: string }
        Returns: boolean
      }
      can_view_lesson_topic_assignment: {
        Args: { _assignment_id: string; _user_id?: string }
        Returns: boolean
      }
      can_view_teacher_textbook_lesson: {
        Args: { _lesson_id: string; _user_id?: string }
        Returns: boolean
      }
      can_view_textbook_lesson: {
        Args: { _lesson_id: string; _user_id?: string }
        Returns: boolean
      }
      cancel_notification: { Args: { _broadcast_id: string }; Returns: boolean }
      check_course_completion: {
        Args: { _textbook_id: string }
        Returns: boolean
      }
      claim_export_job: {
        Args: { _worker_id: string }
        Returns: {
          attempt: number
          completed_at: string | null
          created_at: string
          error_message: string | null
          format: string
          id: string
          lesson_plan_id: string | null
          max_attempts: number
          options: NonNullable<Json>
          output_url: string | null
          started_at: string | null
          status: string
          teacher_id: string
          worker_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "export_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_school_class_as_teacher: {
        Args: { _class_id: string }
        Returns: string
      }
      class_engagement_stats: { Args: { _class_id: string }; Returns: Json }
      class_leaderboard: {
        Args: { _class_id: string }
        Returns: {
          badge_count: number
          level: number
          student_id: string
          total_xp: number
        }[]
      }
      class_leaderboard_student: {
        Args: { _class_id: string }
        Returns: {
          avatar_user_id: string
          badge_count: number
          display_name: string
          is_me: boolean
          level: number
          rank: number
          student_id: string
          xp: number
        }[]
      }
      class_league_week: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_members: number
          avg_xp: number
          class_name: string
          is_mine: boolean
          rank: number
        }[]
      }
      clear_player_hand: { Args: { _player_id: string }; Returns: undefined }
      close_league_week: { Args: { _week?: string }; Returns: number }
      compute_textbook_visibility: {
        Args: { _textbook_id: string }
        Returns: string
      }
      create_employer_workplace_contacts: {
        Args: { p_company?: string; p_row: Json; p_school: string }
        Returns: string
      }
      create_practice_workplace_with_contact: {
        Args: { p_company?: string; p_row: Json; p_school: string }
        Returns: string
      }
      creator_payout_target: {
        Args: { _creator_id: string }
        Returns: {
          recipient_id: string
          recipient_type: string
        }[]
      }
      creator_usage_summary: {
        Args: { _period_month?: string }
        Returns: {
          content_type: string
          event_type: string
          events_count: number
          weight_total: number
        }[]
      }
      demo_ai_reserve: {
        Args: { _fn: string; _user_id: string }
        Returns: boolean
      }
      demo_can_see_assignment: { Args: { _aid: string }; Returns: boolean }
      demo_can_see_class: { Args: { _class_id: string }; Returns: boolean }
      demo_can_see_group: { Args: { _group_id: string }; Returns: boolean }
      demo_can_see_owned: { Args: { _owner: string }; Returns: boolean }
      demo_can_see_portfolio_item: { Args: { _iid: string }; Returns: boolean }
      demo_can_see_session: { Args: { _sid: string }; Returns: boolean }
      demo_can_see_user: { Args: { _target: string }; Returns: boolean }
      demo_claim_final_email: {
        Args: { _pair_id: string }
        Returns: {
          email: string
          final_email_claimed_at: string
          pair_id: string
        }[]
      }
      demo_claim_reminders: {
        Args: { _limit: number }
        Returns: {
          deletes_at: string
          email: string
          kind: string
          pair_id: string
        }[]
      }
      demo_cleanup_candidates: {
        Args: Record<PropertyKey, never>
        Returns: {
          last_active: string
          pair_id: string
          student_user_id: string
          teacher_user_id: string
        }[]
      }
      demo_event_override_for_user: {
        Args: { _user_id: string }
        Returns: {
          active_from: string
          active_until: string
          ai_daily_global: number
          ai_per_account: number
          create_global_day: number
          create_per_ip_hour: number
          live_players_max: number
          materials_max: number
          tag: string
          upload_max_bytes: number
          upload_max_files: number
        }
        SetofOptions: {
          from: "*"
          to: "demo_event_config"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      demo_extend_once: { Args: Record<PropertyKey, never>; Returns: string }
      demo_fill_game_templates: { Args: { _pair_id: string }; Returns: number }
      demo_my_pair_id: { Args: Record<PropertyKey, never>; Returns: string }
      demo_pair_deletes_at: { Args: { _pair_id: string }; Returns: string }
      demo_pair_storage_objects: {
        Args: { _pair_id: string }
        Returns: {
          bucket_id: string
          name: string
        }[]
      }
      demo_purge_pair: { Args: { _pair_id: string }; Returns: Json }
      demo_release_final_email: {
        Args: { _claimed_at: string; _pair_id: string }
        Returns: undefined
      }
      demo_release_reminder: {
        Args: { _had_3d: boolean; _kind: string; _pair_id: string }
        Returns: undefined
      }
      demo_reset_seed: { Args: Record<PropertyKey, never>; Returns: number }
      demo_seed_pair: { Args: { _pair_id: string }; Returns: string }
      demo_storage_upload_ok: {
        Args: { _metadata: Json; _name: string }
        Returns: boolean
      }
      demo_visible_user_ids: { Args: { _uid: string }; Returns: string[] }
      dispatch_scheduled_notifications: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      enroll_by_textbook_code: {
        Args: { _code: string; _student_id: string }
        Returns: string
      }
      ensure_my_course_notebooks: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      find_student_by_code: {
        Args: { _code: string }
        Returns: {
          first_name: string
          id: string
          last_name: string
        }[]
      }
      generate_game_code: { Args: Record<PropertyKey, never>; Returns: string }
      generate_school_registration_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_teacher_join_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_activity_responses: {
        Args: {
          _join_token?: string
          _question_index: number
          _session_id: string
        }
        Returns: {
          answer: Json
          created_at: string
          id: string
          nickname: string
          player_id: string
        }[]
      }
      get_demo_creation_override: {
        Args: { _tag: string }
        Returns: {
          active_from: string
          active_until: string
          ai_daily_global: number
          ai_per_account: number
          create_global_day: number
          create_per_ip_hour: number
          live_players_max: number
          materials_max: number
          tag: string
          upload_max_bytes: number
          upload_max_files: number
        }[]
      }
      get_follower_count: { Args: { _creator_id: string }; Returns: number }
      get_internal_secret: { Args: { _name: string }; Returns: string }
      get_login_password: { Args: { _profile_id: string }; Returns: string }
      get_my_banners: {
        Args: Record<PropertyKey, never>
        Returns: {
          alt_text: string
          created_at: string
          created_by: string
          display_seconds: number
          ends_at: string | null
          hidden_by_admin: boolean
          id: string
          image_path: string | null
          is_active: boolean
          link_url: string | null
          media_type: string
          poster_path: string | null
          school_id: string | null
          scope: string
          sort_order: number
          starts_at: string | null
          target_leadership: boolean
          target_students: boolean
          target_teachers: boolean
          updated_at: string
          video_path: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "banners"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_my_demo_contact_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          consent_version: string
          email_masked: string
          has_contact: boolean
        }[]
      }
      get_my_demo_expiry: {
        Args: Record<PropertyKey, never>
        Returns: {
          days_left: number
          deletes_at: string
          extended: boolean
        }[]
      }
      get_my_demo_limits: {
        Args: Record<PropertyKey, never>
        Returns: {
          key: string
          label: string
          limit: number
          used: number
        }[]
      }
      get_my_demo_pair: {
        Args: Record<PropertyKey, never>
        Returns: {
          event_tag: string
          my_side: string
          return_code: string
        }[]
      }
      get_player_session: {
        Args: { _join_token?: string; _session_id: string }
        Returns: {
          activity_data_safe: Json
          created_at: string
          current_question_index: number
          game_code: string
          id: string
          question_started_at: string
          settings: Json
          status: string
          teacher_id: string
          teams: Json
          title: string
          updated_at: string
          whiteboard_data: Json
          zoom_state: Json
        }[]
      }
      get_public_content_usage_counts: {
        Args: {
          _lesson_plan_ids: string[]
          _textbook_ids: string[]
          _worksheet_ids: string[]
        }
        Returns: {
          kind: string
          source_id: string
          usage_count: number
        }[]
      }
      get_public_textbook_all_lessons: {
        Args: { _textbook_id: string }
        Returns: {
          blocks: Json
          hero_image_url: string
          id: string
          sort_order: number
          title: string
          topic_id: string
          topic_sort_order: number
          topic_title: string
        }[]
      }
      get_public_textbook_first_lesson: {
        Args: { _textbook_id: string }
        Returns: {
          blocks: Json
          hero_image_url: string
          id: string
          title: string
        }[]
      }
      get_public_textbook_lesson: {
        Args: { _lesson_id: string; _textbook_id: string }
        Returns: {
          blocks: Json
          hero_image_url: string
          id: string
          title: string
        }[]
      }
      get_public_textbook_outline: {
        Args: { _textbook_id: string }
        Returns: {
          chapter_id: string
          chapter_sort_order: number
          chapter_title: string
          lesson_count: number
          textbook_id: string
          textbook_title: string
          total_lessons: number
        }[]
      }
      get_session_questions: {
        Args: { _join_token?: string; _session_id: string }
        Returns: Json
      }
      get_user_school_id: { Args: { _user_id: string }; Returns: string }
      grant_avatar_item_by_teacher: {
        Args: { p_item_slug: string; p_student_id: string }
        Returns: undefined
      }
      has_active_textbook_trial: {
        Args: { _textbook_id: string; _user_id: string }
        Returns: boolean
      }
      has_elevated_role: { Args: { _user_id: string }; Returns: boolean }
      has_login_credential: { Args: { _profile_id: string }; Returns: boolean }
      has_pin: { Args: { _profile_id?: string }; Returns: boolean }
      has_staff_permission: {
        Args: { _module: string; _need_edit?: boolean; _user_id: string }
        Returns: boolean
      }
      import_employer_contacts: {
        Args: { p_rows: Json; p_school: string }
        Returns: string[]
      }
      import_practice_workplaces: {
        Args: { p_rows: Json; p_school: string }
        Returns: string[]
      }
      import_practice_workplaces_with_contacts: {
        Args: { p_rows: Json; p_school: string }
        Returns: string[]
      }
      increment_player_score: {
        Args: { _player_id: string; _score_delta: number }
        Returns: undefined
      }
      is_active_staff: { Args: { _user_id: string }; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin_or_teacher: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_assignment_group_member: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      is_class_homeroom_teacher: {
        Args: { _class_id: string; _user_id: string }
        Returns: boolean
      }
      is_class_linked_textbook: {
        Args: { _textbook_id: string; _user_id: string }
        Returns: boolean
      }
      is_class_owner: {
        Args: { _class_id: string; _user_id: string }
        Returns: boolean
      }
      is_class_teacher: {
        Args: { _class_id: string; _user_id: string }
        Returns: boolean
      }
      is_conversation_participant: {
        Args: { _conv: string; _user: string }
        Returns: boolean
      }
      is_demo_user: { Args: { _user_id: string }; Returns: boolean }
      is_direct_shared_textbook: {
        Args: { _textbook_id: string; _user_id: string }
        Returns: boolean
      }
      is_direct_shared_textbook_with_worksheets: {
        Args: { _textbook_id: string; _user_id: string }
        Returns: boolean
      }
      is_enrolled_in_textbook: {
        Args: { _student_id: string; _textbook_id: string }
        Returns: boolean
      }
      is_game_session_participant: {
        Args: { _join_token?: string; _session_id: string }
        Returns: boolean
      }
      is_parent_of_student: {
        Args: { _student_id: string; _user_id: string }
        Returns: boolean
      }
      is_parent_only: { Args: { _uid: string }; Returns: boolean }
      is_player_in_game_session: {
        Args: { _session_id: string }
        Returns: boolean
      }
      is_practice_lead_for_class: {
        Args: { _class_id: string; _user_id: string }
        Returns: boolean
      }
      is_preview_owner: { Args: { _student: string }; Returns: boolean }
      is_preview_student: { Args: { _uid: string }; Returns: boolean }
      is_public_shared_textbook: {
        Args: { _textbook_id: string }
        Returns: boolean
      }
      is_school_admin: { Args: { _user_id: string }; Returns: boolean }
      is_school_admin_of: {
        Args: { _school_id: string; _user_id: string }
        Returns: boolean
      }
      is_school_leadership: {
        Args: { _school_id: string; _user_id: string }
        Returns: boolean
      }
      is_subject_collaborator_of: {
        Args: { _owner_id: string; _subject_id: string; _user_id: string }
        Returns: boolean
      }
      is_teacher_of_game_session: {
        Args: { _session_id: string }
        Returns: boolean
      }
      is_teacher_of_student: {
        Args: { _student_id: string; _user_id: string }
        Returns: boolean
      }
      is_teaching_staff: { Args: { _user_id: string }; Returns: boolean }
      is_teaching_unit_collaborator: {
        Args: {
          _class_id: string
          _group_id: string
          _subject_id: string
          _user_id: string
        }
        Returns: boolean
      }
      is_worksheet_in_direct_shared_textbook: {
        Args: { _user_id: string; _worksheet_id: string }
        Returns: boolean
      }
      is_worksheet_in_student_lesson_plan: {
        Args: { _worksheet_id: string }
        Returns: boolean
      }
      join_class_as_teacher: {
        Args: { _code: string; _user_id: string }
        Returns: string
      }
      join_class_by_code: {
        Args: { _code: string; _user_id: string }
        Returns: string
      }
      join_school_by_code: {
        Args: { _code: string; _user_id: string }
        Returns: string
      }
      league_display_name: {
        Args: { _mode: string; _user: string }
        Returns: string
      }
      league_week_standings: {
        Args: { _school: string; _week: string }
        Returns: {
          grade: number
          group_no: number
          group_size: number
          rank: number
          tier: number
          user_id: string
          xp: number
        }[]
      }
      league_week_start: { Args: { _ts?: string }; Returns: string }
      link_parent_by_student_code: {
        Args: { _code: string }
        Returns: {
          first_name: string
          id: string
          last_name: string
        }[]
      }
      log_audit_event: {
        Args: {
          _action: string
          _details?: Json
          _target_id?: string
          _target_type?: string
        }
        Returns: undefined
      }
      manage_employer_contact: {
        Args: { p_action: string; p_contact: string }
        Returns: undefined
      }
      manage_practice_contact: {
        Args: { p_action: string; p_contact: string }
        Returns: undefined
      }
      marketplace_current_commission: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      marketplace_phase_metrics: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_schools: number
          active_subscriptions: number
          items_for_sale: number
          monthly_downloads: number
        }[]
      }
      meeting_task_completions: {
        Args: { _meeting_id: string }
        Returns: {
          done: boolean
          task_id: string
        }[]
      }
      messenger_contacts: {
        Args: Record<PropertyKey, never>
        Returns: {
          class_id: string
          class_name: string
          id: string
          is_teacher: boolean
          name: string
        }[]
      }
      messenger_conversation_creator: {
        Args: { _conv: string }
        Returns: string
      }
      messenger_conversation_type: { Args: { _conv: string }; Returns: string }
      messenger_is_member: { Args: { _user: string }; Returns: boolean }
      messenger_is_teacher: { Args: { _user: string }; Returns: boolean }
      messenger_message_conversation: {
        Args: { _msg: string }
        Returns: string
      }
      messenger_participant_count: { Args: { _conv: string }; Returns: number }
      my_league_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          opted_out: boolean
          school_enabled: boolean
          tier: number
        }[]
      }
      my_practice_access: { Args: Record<PropertyKey, never>; Returns: Json }
      my_practice_diary_classes: {
        Args: Record<PropertyKey, never>
        Returns: {
          class_id: string
          class_name: string
          school_id: string
        }[]
      }
      my_practice_diary_feedback: {
        Args: Record<PropertyKey, never>
        Returns: {
          checked: boolean
          invalid_at: string
          invalid_evaluation: string
          invalid_grade: number
          invalid_not_graded: boolean
          invalid_responsible_name: string
          portal_confirmed_at: string
          portal_evaluation: string
          portal_grade: number
          portal_not_graded: boolean
          portal_responsible_name: string
          resubmitted_at: string
          return_reason: string
          return_source: string
          returned_at: string
          week_id: string
        }[]
      }
      my_practice_employer_schools: {
        Args: Record<PropertyKey, never>
        Returns: {
          all_fields: boolean
          field_keys: string[]
          school_id: string
          school_name: string
        }[]
      }
      my_practice_review_queue: {
        Args: { p_from: string; p_to: string }
        Returns: {
          checked: boolean
          class_id: string
          day_count: number
          grade: number
          hours: number
          not_graded: boolean
          overdue: boolean
          returned: boolean
          reviewed: boolean
          school_id: string
          student_id: string
          submitted_at: string
          week_id: string
          week_start: string
          week_status: string
        }[]
      }
      my_practice_week_checked: { Args: { p_week: string }; Returns: boolean }
      my_practice_workplace_info: {
        Args: { p_class?: string }
        Returns: {
          company_name: string
          contact: string
          contact_name: string
          valid_from: string
          valid_to: string
          workplace_address: string
          workplace_name: string
        }[]
      }
      my_preview_student_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_school_sale_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          allows_teacher_creators: boolean
          creator_payout_recipient: string
          school_id: string
          school_name: string
        }[]
      }
      notify_deadline_soon: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      owns_notebook: { Args: { _notebook_id: string }; Returns: boolean }
      owns_subject_group: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      owns_textbook: {
        Args: { _teacher_id: string; _textbook_id: string }
        Returns: boolean
      }
      practice_assign_student_fields: {
        Args: { p_class: string; p_field: string; p_students: string[] }
        Returns: number
      }
      practice_assign_students_to_workplace: {
        Args: {
          p_from: string
          p_move?: boolean
          p_students: string[]
          p_to: string
          p_workplace: string
        }
        Returns: number
      }
      practice_assign_students_to_workplace_classes: {
        Args: {
          p_classes: string[]
          p_from: string
          p_move?: boolean
          p_students: string[]
          p_to: string
          p_workplace: string
        }
        Returns: number
      }
      practice_attachment_delete: {
        Args: { p_actor: string; p_attachment: string }
        Returns: string
      }
      practice_attachment_read: { Args: { p_entry: string }; Returns: boolean }
      practice_attachment_register: {
        Args: {
          p_actor: string
          p_entry: string
          p_key: string
          p_mime: string
          p_size: number
        }
        Returns: string
      }
      practice_attendance_grid: {
        Args: { p_class: string; p_from: string; p_to: string }
        Returns: {
          can_write: boolean
          class_id: string
          day: string
          diary_absent: boolean
          diary_confirmation: string
          diary_from: string
          diary_hours: number
          diary_status: string
          diary_to: string
          first_name: string
          last_name: string
          planned: boolean
          school_id: string
          status: string
          student_id: string
        }[]
      }
      practice_attendance_holiday: { Args: { p_day: string }; Returns: boolean }
      practice_attendance_planned: {
        Args: { p_class: string; p_day: string; p_student: string }
        Returns: boolean
      }
      practice_attendance_readable: {
        Args: { p_class: string; p_student: string }
        Returns: boolean
      }
      practice_attendance_save: {
        Args: {
          p_class: string
          p_day: string
          p_reason: string
          p_status: string
          p_student: string
        }
        Returns: {
          class_id: string
          correction_reason: string
          day: string
          id: string
          status: string
          student_id: string
        }[]
      }
      practice_attendance_writable: {
        Args: { p_class: string }
        Returns: boolean
      }
      practice_can_manage_class: {
        Args: { _class_id: string; _user_id: string }
        Returns: boolean
      }
      practice_can_view_attendance: {
        Args: { _class_id: string; _user_id: string }
        Returns: boolean
      }
      practice_class_active: {
        Args: { _class_id: string; _day?: string }
        Returns: boolean
      }
      practice_class_student_roster: {
        Args: { p_class: string }
        Returns: {
          display_name: string
          email: string
          first_name: string
          last_name: string
          student_id: string
        }[]
      }
      practice_diary_attendance: {
        Args: { p_class: string; p_from: string; p_to: string }
        Returns: {
          absent: boolean
          confirmation_state: string
          hours: number
          status: string
          student_id: string
          time_from: string
          time_to: string
          work_date: string
        }[]
      }
      practice_diary_day_planned: {
        Args: { p_class: string; p_day: string; p_student: string }
        Returns: boolean
      }
      practice_diary_edit_week: { Args: { p_week: string }; Returns: boolean }
      practice_diary_read_week: { Args: { p_week: string }; Returns: boolean }
      practice_employer_company: {
        Args: { p_company: string; p_edit?: boolean }
        Returns: boolean
      }
      practice_employer_fields: {
        Args: { p_school: string }
        Returns: string[]
      }
      practice_employer_leadership: {
        Args: { p_school: string }
        Returns: boolean
      }
      practice_employer_school: { Args: { p_school: string }; Returns: boolean }
      practice_employer_site: { Args: { p_site: string }; Returns: boolean }
      practice_end_workplace_student: {
        Args: { p_placement: string }
        Returns: undefined
      }
      practice_field_row_visible: {
        Args: {
          p_class: string
          p_field: string
          p_school: string
          p_student: string
        }
        Returns: boolean
      }
      practice_invitation_contact_email: {
        Args: { p_workplace: string }
        Returns: string
      }
      practice_is_lead_for_student: {
        Args: { p_class: string; p_student: string; p_user: string }
        Returns: boolean
      }
      practice_move_students: {
        Args: {
          p_from: string
          p_students: string[]
          p_to: string
          p_workplace: string
        }
        Returns: Json
      }
      practice_portal_command: {
        Args: { p_action: string; p_data: Json }
        Returns: Json
      }
      practice_portal_command_core: {
        Args: { p_action: string; p_data: Json }
        Returns: Json
      }
      practice_return_week: {
        Args: {
          p_actor: string
          p_actor_name?: string
          p_reason: string
          p_source: string
          p_week: string
        }
        Returns: undefined
      }
      practice_review_read: { Args: { p_week: string }; Returns: boolean }
      practice_review_write: { Args: { p_week: string }; Returns: boolean }
      practice_rotation_manage: { Args: { p_class: string }; Returns: boolean }
      practice_rotation_member: { Args: { p_class: string }; Returns: boolean }
      practice_rotation_roster: {
        Args: { p_class: string }
        Returns: {
          display_name: string
          student_id: string
        }[]
      }
      practice_school_return_week: {
        Args: { p_reason: string; p_week: string }
        Returns: undefined
      }
      practice_student_active: {
        Args: { _class_id: string; _day?: string; _student_id: string }
        Returns: boolean
      }
      practice_student_field: {
        Args: { p_class: string; p_student: string }
        Returns: string
      }
      practice_week_checks_set: {
        Args: { p_checked: boolean; p_week_ids: string[] }
        Returns: {
          changed: boolean
          reason: string
          week_id: string
        }[]
      }
      practice_week_has_review: { Args: { p_week: string }; Returns: boolean }
      practice_workplace_student_access: {
        Args: { p_class: string; p_field: string; p_school: string }
        Returns: boolean
      }
      practice_workplace_student_data: {
        Args: { p_school: string }
        Returns: Json
      }
      prepare_practice_workplace_invitation: {
        Args: { p_workplace: string }
        Returns: Json
      }
      publish_due_assignments: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      publish_due_lessons: { Args: Record<PropertyKey, never>; Returns: number }
      publish_due_worksheets: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      publish_live_draft: {
        Args: { _draft_id: string; _go_to: boolean; _position: number }
        Returns: number
      }
      purge_deleted_textbooks: {
        Args: { _older_than_days?: number }
        Returns: number
      }
      raise_hand: {
        Args: { _join_token: string; _raised: boolean }
        Returns: undefined
      }
      read_schedule_exceptions: {
        Args: { _from: string; _to: string }
        Returns: {
          action: string
          class_id: string | null
          class_slot_id: string | null
          created_at: string
          group_id: string | null
          id: string
          new_date: string | null
          new_end: string | null
          new_start: string | null
          original_date: string
          owner_id: string
          public_reason: string
          reason_visible: boolean
          request_id: string
          revision: number
          source_id: string
          source_kind: string
          state: string
          updated_at: string
          visible_to_students: boolean
        }[]
        SetofOptions: {
          from: "*"
          to: "schedule_exceptions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      reap_stale_export_jobs: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      record_marketplace_usage: {
        Args: {
          _content_id: string
          _content_type: string
          _creator_id: string
          _event_type: string
          _subscription_id: string
        }
        Returns: string
      }
      regenerate_school_registration_code: {
        Args: { _school_id: string }
        Returns: string
      }
      reserve_email_send_slot: {
        Args: { _interval_ms?: number }
        Returns: number
      }
      reserve_room_series: {
        Args: {
          p_day_of_week: number
          p_purpose_note?: string
          p_resource_id: string
          p_schedule_entry_id: string
          p_time_from: string
          p_time_to: string
          p_valid_from?: string
          p_valid_to?: string
          p_week_parity?: string
        }
        Returns: Json
      }
      reset_class_leaderboard: {
        Args: { _class_id: string }
        Returns: undefined
      }
      resource_in_my_school: {
        Args: { _resource_id: string }
        Returns: boolean
      }
      run_log_retention: { Args: Record<PropertyKey, never>; Returns: Json }
      save_employer_contact: {
        Args: {
          p_contact: Json
          p_kind?: string
          p_level: string
          p_primary?: boolean
          p_target: string
        }
        Returns: string
      }
      save_practice_contact: {
        Args: { p_contact: Json; p_primary?: boolean; p_workplace: string }
        Returns: string
      }
      save_schedule_exception: {
        Args: {
          _action: string
          _expected_revision: number
          _kind: string
          _new_date: string
          _new_end: string
          _new_start: string
          _next_date?: string
          _note: string
          _original_date: string
          _plan_action?: string
          _plan_ids?: string[]
          _reason: string
          _request_id: string
          _share: boolean
          _source_id: string
        }
        Returns: {
          action: string
          class_id: string | null
          class_slot_id: string | null
          created_at: string
          group_id: string | null
          id: string
          new_date: string | null
          new_end: string | null
          new_start: string | null
          original_date: string
          owner_id: string
          public_reason: string
          reason_visible: boolean
          request_id: string
          revision: number
          source_id: string
          source_kind: string
          state: string
          updated_at: string
          visible_to_students: boolean
        }
        SetofOptions: {
          from: "*"
          to: "schedule_exceptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      schedule_demo_access: {
        Args: { _class: string; _group: string; _owner: string }
        Returns: boolean
      }
      schedule_source_occurrence: {
        Args: { _date: string; _id: string; _kind: string }
        Returns: Json
      }
      school_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          academic_title: string
          first_name: string
          id: string
          last_name: string
          school_id: string
        }[]
      }
      school_engagement_overview: {
        Args: { _school_id: string }
        Returns: Json
      }
      school_league_week: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_user_id: string
          display_name: string
          group_size: number
          is_me: boolean
          rank: number
          status: string
          tier: number
          week_start: string
          xp: number
        }[]
      }
      school_license_usage: {
        Args: { _school_id: string }
        Returns: {
          school_id: string
          students_used: number
          teachers_used: number
        }[]
      }
      school_license_usage_all: {
        Args: Record<PropertyKey, never>
        Returns: {
          school_id: string
          students_used: number
          teachers_used: number
        }[]
      }
      school_module_active: {
        Args: { _module: string; _school_id: string }
        Returns: boolean
      }
      school_overview_stats: { Args: { _school_id: string }; Returns: Json }
      search_teacher_directory: {
        Args: { _term: string }
        Returns: {
          email: string
          first_name: string
          id: string
          last_name: string
          same_school: boolean
        }[]
      }
      send_admin_notification: {
        Args: {
          _body: string
          _link?: string
          _recipient_ids: string[]
          _title: string
        }
        Returns: number
      }
      send_notification: {
        Args: {
          _content: string
          _link?: string
          _receiver_ids?: string[]
          _receiver_type: string
          _scheduled_at?: string
          _title: string
          _type?: string
        }
        Returns: string
      }
      set_game_whiteboard_slide_strokes:
        | {
            Args: { _session_id: string; _slide_index: number; _strokes: Json }
            Returns: Json
          }
        | {
            Args: {
              _join_token?: string
              _session_id: string
              _slide_index: number
              _strokes: Json
            }
            Returns: Json
          }
      set_league_opt_out: { Args: { _opt_out: boolean }; Returns: boolean }
      set_login_password: {
        Args: { _password: string; _profile_id: string }
        Returns: Json
      }
      set_question_answered: {
        Args: { _answered: boolean; _question_id: string }
        Returns: undefined
      }
      set_schedule_exception_reason_visible: {
        Args: { _exception_id: string; _visible: boolean }
        Returns: boolean
      }
      set_school_event_dismissed_for_all: {
        Args: { _dismissed: boolean; _event_id: string }
        Returns: undefined
      }
      set_student_index: {
        Args: { _index: number; _join_token: string }
        Returns: undefined
      }
      set_user_pin: { Args: { _pin: string }; Returns: Json }
      set_user_pin_for: {
        Args: { _pin: string; _profile_id: string }
        Returns: Json
      }
      strip_correct_flags: { Args: { _data: Json }; Returns: Json }
      student_schedule_changes: {
        Args: { _from: string; _to: string }
        Returns: {
          action: string
          class_id: string
          class_slot_id: string
          group_id: string
          id: string
          new_date: string
          new_end: string
          new_start: string
          original_date: string
          public_reason: string
          source_id: string
          source_kind: string
        }[]
      }
      subject_dependency_counts: {
        Args: { _subject_ids: string[] }
        Returns: {
          class_subject_count: number
          group_count: number
          subject_id: string
        }[]
      }
      submit_live_question: {
        Args: { _join_token: string; _text: string }
        Returns: string
      }
      submit_portfolio_assignment: {
        Args: { _attempt_id: string }
        Returns: Json
      }
      sync_avatar_unlocks: {
        Args: { p_student_id: string }
        Returns: undefined
      }
      teacher_display_names: {
        Args: { _ids: string[] }
        Returns: {
          first_name: string
          id: string
          last_name: string
        }[]
      }
      toggle_game_whiteboard: { Args: { _session_id: string }; Returns: Json }
      toggle_question_vote: {
        Args: { _join_token: string; _question_id: string }
        Returns: boolean
      }
      verify_academy_certificate: {
        Args: { _cert_number: string }
        Returns: {
          certificate_number: string
          course_audience: string
          course_title: string
          issued_at: string
          recipient_name: string
        }[]
      }
      verify_academy_pathway_certificate: {
        Args: { _cert_number: string }
        Returns: {
          certificate_number: string
          courses: Json
          issued_at: string
          pathway_description: string
          pathway_title: string
          recipient_name: string
        }[]
      }
      verify_pin_login: {
        Args: { _pin: string; _username: string }
        Returns: Json
      }
    }
    Enums: {
      account_status: "pending" | "approved" | "blocked"
      app_role:
        | "admin"
        | "user"
        | "teacher"
        | "rodic"
        | "school_admin"
        | "lektor"
      school_meeting_type:
        | "predmetova"
        | "pedagogicka"
        | "ctvrtletni"
        | "pololetni"
        | "trictvrtletni"
        | "zaverecna"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      account_status: ["pending", "approved", "blocked"],
      app_role: ["admin", "user", "teacher", "rodic", "school_admin", "lektor"],
      school_meeting_type: [
        "predmetova",
        "pedagogicka",
        "ctvrtletni",
        "pololetni",
        "trictvrtletni",
        "zaverecna",
      ],
    },
  },
} as const
