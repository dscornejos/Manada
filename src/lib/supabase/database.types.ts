
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "care_events": {
                  Row: {
                    "assigned_to": string | null,"created_at": string,"done_at": string | null,"done_by": string | null,"due_on": string,"due_time": string | null,"id": string,"note": string | null,"pet_id": string,"plan_id": string,"status": Database["public"]['Enums']["care_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"created_at"?: string,"done_at"?: string | null,"done_by"?: string | null,"due_on": string,"due_time"?: string | null,"id"?: string,"note"?: string | null,"pet_id": string,"plan_id": string,"status"?: Database["public"]['Enums']["care_status"]
                  }
                  Update: {
                    "assigned_to"?: string | null,"created_at"?: string,"done_at"?: string | null,"done_by"?: string | null,"due_on"?: string,"due_time"?: string | null,"id"?: string,"note"?: string | null,"pet_id"?: string,"plan_id"?: string,"status"?: Database["public"]['Enums']["care_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_events_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_events_done_by_fkey"
      columns: ["done_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_events_plan_id_pet_id_fkey"
      columns: ["plan_id","pet_id"]
isOneToOne: false
      referencedRelation: "care_plans"
      referencedColumns: ["id","pet_id"]
    }
                  ]
                },"care_plans": {
                  Row: {
                    "active": boolean,"assigned_to": string | null,"created_at": string,"created_by": string | null,"ends_on": string | null,"generate_from": string,"id": string,"kind": Database["public"]['Enums']["care_kind"],"note": string | null,"pet_id": string,"remind_days_before": (number)[],"repeat_every": number | null,"repeat_from": Database["public"]['Enums']["repeat_from"],"repeat_unit": Database["public"]['Enums']["repeat_unit"] | null,"starts_on": string,"times": (string)[],"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"assigned_to"?: string | null,"created_at"?: string,"created_by"?: string | null,"ends_on"?: string | null,"generate_from"?: string,"id"?: string,"kind": Database["public"]['Enums']["care_kind"],"note"?: string | null,"pet_id": string,"remind_days_before"?: (number)[],"repeat_every"?: number | null,"repeat_from"?: Database["public"]['Enums']["repeat_from"],"repeat_unit"?: Database["public"]['Enums']["repeat_unit"] | null,"starts_on": string,"times"?: (string)[],"title": string
                  }
                  Update: {
                    "active"?: boolean,"assigned_to"?: string | null,"created_at"?: string,"created_by"?: string | null,"ends_on"?: string | null,"generate_from"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["care_kind"],"note"?: string | null,"pet_id"?: string,"remind_days_before"?: (number)[],"repeat_every"?: number | null,"repeat_from"?: Database["public"]['Enums']["repeat_from"],"repeat_unit"?: Database["public"]['Enums']["repeat_unit"] | null,"starts_on"?: string,"times"?: (string)[],"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_plans_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_plans_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_plans_pet_id_fkey"
      columns: ["pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id"]
    }
                  ]
                },"care_templates": {
                  Row: {
                    "id": string,"kind": Database["public"]['Enums']["care_kind"],"note": string | null,"repeat_every": number | null,"repeat_from": Database["public"]['Enums']["repeat_from"],"repeat_unit": Database["public"]['Enums']["repeat_unit"] | null,"reviewed_by_vet": boolean,"sort_order": number,"species": Database["public"]['Enums']["pet_species"],"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"kind": Database["public"]['Enums']["care_kind"],"note"?: string | null,"repeat_every"?: number | null,"repeat_from"?: Database["public"]['Enums']["repeat_from"],"repeat_unit"?: Database["public"]['Enums']["repeat_unit"] | null,"reviewed_by_vet"?: boolean,"sort_order"?: number,"species": Database["public"]['Enums']["pet_species"],"title": string
                  }
                  Update: {
                    "id"?: string,"kind"?: Database["public"]['Enums']["care_kind"],"note"?: string | null,"repeat_every"?: number | null,"repeat_from"?: Database["public"]['Enums']["repeat_from"],"repeat_unit"?: Database["public"]['Enums']["repeat_unit"] | null,"reviewed_by_vet"?: boolean,"sort_order"?: number,"species"?: Database["public"]['Enums']["pet_species"],"title"?: string
                  }
                  Relationships: [
                    
                  ]
                },"expenses": {
                  Row: {
                    "amount": number,"care_event_id": string | null,"category": Database["public"]['Enums']["expense_category"],"created_at": string,"created_by": string | null,"currency": string,"id": string,"note": string | null,"paid_by": string | null,"pet_id": string,"spent_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"care_event_id"?: string | null,"category": Database["public"]['Enums']["expense_category"],"created_at"?: string,"created_by"?: string | null,"currency"?: string,"id"?: string,"note"?: string | null,"paid_by"?: string | null,"pet_id": string,"spent_on": string
                  }
                  Update: {
                    "amount"?: number,"care_event_id"?: string | null,"category"?: Database["public"]['Enums']["expense_category"],"created_at"?: string,"created_by"?: string | null,"currency"?: string,"id"?: string,"note"?: string | null,"paid_by"?: string | null,"pet_id"?: string,"spent_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_care_event_id_pet_id_fkey"
      columns: ["care_event_id","pet_id"]
isOneToOne: false
      referencedRelation: "care_events"
      referencedColumns: ["id","pet_id"]
    },{
      foreignKeyName: "expenses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_paid_by_fkey"
      columns: ["paid_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_pet_id_fkey"
      columns: ["pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id"]
    }
                  ]
                },"health_records": {
                  Row: {
                    "attachment_path": string | null,"created_at": string,"created_by": string | null,"id": string,"kind": Database["public"]['Enums']["health_kind"],"note": string | null,"occurred_on": string | null,"pet_id": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["health_kind"],"note"?: string | null,"occurred_on"?: string | null,"pet_id": string,"title": string
                  }
                  Update: {
                    "attachment_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["health_kind"],"note"?: string | null,"occurred_on"?: string | null,"pet_id"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "health_records_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "health_records_pet_id_fkey"
      columns: ["pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id"]
    }
                  ]
                },"house_notes": {
                  Row: {
                    "body": string,"pet_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"pet_id": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"pet_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "house_notes_pet_id_user_id_fkey"
      columns: ["pet_id","user_id"]
isOneToOne: true
      referencedRelation: "pet_members"
      referencedColumns: ["pet_id","user_id"]
    }
                  ]
                },"pet_cards": {
                  Row: {
                    "created_at": string,"pet_id": string,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"pet_id": string,"token"?: string
                  }
                  Update: {
                    "created_at"?: string,"pet_id"?: string,"token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pet_cards_pet_id_fkey"
      columns: ["pet_id"]
isOneToOne: true
      referencedRelation: "pets"
      referencedColumns: ["id"]
    }
                  ]
                },"pet_invitations": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"created_at": string,"created_by": string | null,"ends_on": string | null,"expires_at": string,"house_note": string | null,"id": string,"pet_id": string,"revoked_at": string | null,"role": Database["public"]['Enums']["member_role"],"starts_on": string | null,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"ends_on"?: string | null,"expires_at"?: string,"house_note"?: string | null,"id"?: string,"pet_id": string,"revoked_at"?: string | null,"role": Database["public"]['Enums']["member_role"],"starts_on"?: string | null,"token_hash": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"ends_on"?: string | null,"expires_at"?: string,"house_note"?: string | null,"id"?: string,"pet_id"?: string,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"starts_on"?: string | null,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pet_invitations_accepted_by_fkey"
      columns: ["accepted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pet_invitations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pet_invitations_pet_id_fkey"
      columns: ["pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id"]
    }
                  ]
                },"pet_members": {
                  Row: {
                    "created_at": string,"ends_on": string | null,"pet_id": string,"role": Database["public"]['Enums']["member_role"],"starts_on": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ends_on"?: string | null,"pet_id": string,"role": Database["public"]['Enums']["member_role"],"starts_on"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"ends_on"?: string | null,"pet_id"?: string,"role"?: Database["public"]['Enums']["member_role"],"starts_on"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pet_members_pet_id_fkey"
      columns: ["pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pet_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"pets": {
                  Row: {
                    "archived_at": string | null,"birth_date": string | null,"birth_date_approximate": boolean,"breed": string | null,"clinic_address": string | null,"clinic_name": string | null,"clinic_phone": string | null,"collar_color": string,"created_at": string,"created_by": string | null,"diet_note": string | null,"id": string,"name": string,"neutered": boolean | null,"photo_path": string | null,"sex": Database["public"]['Enums']["pet_sex"],"species": Database["public"]['Enums']["pet_species"],"vet_name": string | null,"vet_phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"birth_date"?: string | null,"birth_date_approximate"?: boolean,"breed"?: string | null,"clinic_address"?: string | null,"clinic_name"?: string | null,"clinic_phone"?: string | null,"collar_color"?: string,"created_at"?: string,"created_by"?: string | null,"diet_note"?: string | null,"id"?: string,"name": string,"neutered"?: boolean | null,"photo_path"?: string | null,"sex"?: Database["public"]['Enums']["pet_sex"],"species": Database["public"]['Enums']["pet_species"],"vet_name"?: string | null,"vet_phone"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"birth_date"?: string | null,"birth_date_approximate"?: boolean,"breed"?: string | null,"clinic_address"?: string | null,"clinic_name"?: string | null,"clinic_phone"?: string | null,"collar_color"?: string,"created_at"?: string,"created_by"?: string | null,"diet_note"?: string | null,"id"?: string,"name"?: string,"neutered"?: boolean | null,"photo_path"?: string | null,"sex"?: Database["public"]['Enums']["pet_sex"],"species"?: Database["public"]['Enums']["pet_species"],"vet_name"?: string | null,"vet_phone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pets_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"reminder_time": string,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string,"id": string,"reminder_time"?: string,"timezone"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"reminder_time"?: string,"timezone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth_key": string,"created_at": string,"endpoint": string,"id": string,"last_success_at": string | null,"p256dh": string,"user_agent": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth_key": string,"created_at"?: string,"endpoint": string,"id"?: string,"last_success_at"?: string | null,"p256dh": string,"user_agent"?: string | null,"user_id": string
                  }
                  Update: {
                    "auth_key"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"last_success_at"?: string | null,"p256dh"?: string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reminder_deliveries": {
                  Row: {
                    "attempts": number,"care_event_id": string,"channel": Database["public"]['Enums']["reminder_channel"],"claimed_at": string | null,"created_at": string,"days_before": number,"error": string | null,"id": string,"scheduled_for": string,"sent_at": string | null,"status": Database["public"]['Enums']["delivery_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"care_event_id": string,"channel": Database["public"]['Enums']["reminder_channel"],"claimed_at"?: string | null,"created_at"?: string,"days_before": number,"error"?: string | null,"id"?: string,"scheduled_for": string,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["delivery_status"],"user_id": string
                  }
                  Update: {
                    "attempts"?: number,"care_event_id"?: string,"channel"?: Database["public"]['Enums']["reminder_channel"],"claimed_at"?: string | null,"created_at"?: string,"days_before"?: number,"error"?: string | null,"id"?: string,"scheduled_for"?: string,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["delivery_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminder_deliveries_care_event_id_fkey"
      columns: ["care_event_id"]
isOneToOne: false
      referencedRelation: "care_events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminder_deliveries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"symptoms": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"kind": Database["public"]['Enums']["symptom_kind"],"note": string | null,"occurred_at": string | null,"occurred_on": string,"pet_id": string,"photo_path": string | null,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["symptom_kind"],"note"?: string | null,"occurred_at"?: string | null,"occurred_on": string,"pet_id": string,"photo_path"?: string | null,"title"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["symptom_kind"],"note"?: string | null,"occurred_at"?: string | null,"occurred_on"?: string,"pet_id"?: string,"photo_path"?: string | null,"title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "symptoms_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "symptoms_pet_id_fkey"
      columns: ["pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id"]
    }
                  ]
                },"weights": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"kg": number,"pet_id": string,"weighed_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"kg": number,"pet_id": string,"weighed_on": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"kg"?: number,"pet_id"?: string,"weighed_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "weights_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "weights_pet_id_fkey"
      columns: ["pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_token": string }; Returns: string
                           },
"claim_reminders":
{ Args: { "p_email": boolean,"p_limit"?: number,"p_now"?: string,"p_push": boolean }; Returns: {
              "care_event_id": string,"channel": Database["public"]['Enums']["reminder_channel"],"delivery_id": string,"due_on": string,"due_time": string,"email": string,"pet_name": string,"timezone": string,"title": string,"user_id": string
            }[]
                           },
"complete_care_event":
{ Args: { "p_event_id": string,"p_note"?: string,"p_status"?: Database["public"]['Enums']["care_status"] }; Returns: {
              "assigned_to": string | null,
"created_at": string,
"done_at": string | null,
"done_by": string | null,
"due_on": string,
"due_time": string | null,
"id": string,
"note": string | null,
"pet_id": string,
"plan_id": string,
"status": Database["public"]['Enums']["care_status"]
            }
                          SetofOptions: {
        from: "*"
        to: "care_events"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_invitation":
{ Args: { "p_ends_on"?: string,"p_house_note"?: string,"p_pet_id": string,"p_role": Database["public"]['Enums']["member_role"],"p_starts_on"?: string }; Returns: {
              "expires_at": string,"invitation_id": string,"token": string
            }[]
                           },
"create_pet":
{ Args: { "p_birth_date"?: string,"p_birth_date_approximate"?: boolean,"p_breed"?: string,"p_collar_color"?: string,"p_diet_note"?: string,"p_name": string,"p_neutered"?: boolean,"p_sex"?: Database["public"]['Enums']["pet_sex"],"p_species": Database["public"]['Enums']["pet_species"] }; Returns: string
                           },
"create_pet_card":
{ Args: { "p_pet_id": string }; Returns: string
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"finish_reminder":
{ Args: { "p_error"?: string,"p_id": string,"p_retry"?: boolean,"p_sent": boolean }; Returns: undefined
                           },
"leave_pet":
{ Args: { "p_pet_id": string }; Returns: boolean
                           },
"my_stays":
{ Args: Record<PropertyKey, never>; Returns: {
              "ends_on": string,"pet_id": string,"pet_name": string,"starts_on": string,"today": string
            }[]
                           },
"preview_invitation":
{ Args: { "p_token": string }; Returns: {
              "ends_on": string,"expires_at": string,"pet_name": string,"pet_photo_path": string,"role": Database["public"]['Enums']["member_role"],"starts_on": string
            }[]
                           },
"preview_pet_card":
{ Args: { "p_pet_id": string }; Returns: Json
                           },
"read_pet_card":
{ Args: { "p_token": string }; Returns: Json
                           },
"register_push_subscription":
{ Args: { "p_auth_key": string,"p_endpoint": string,"p_p256dh": string,"p_user_agent"?: string }; Returns: undefined
                           },
"reopen_care_event":
{ Args: { "p_event_id": string }; Returns: {
              "assigned_to": string | null,
"created_at": string,
"done_at": string | null,
"done_by": string | null,
"due_on": string,
"due_time": string | null,
"id": string,
"note": string | null,
"pet_id": string,
"plan_id": string,
"status": Database["public"]['Enums']["care_status"]
            }
                          SetofOptions: {
        from: "*"
        to: "care_events"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            "care_kind": "vaccine"|"deworming"|"antiparasitic"|"bath"|"grooming"|"medication"|"vet_visit"|"other","care_status": "pending"|"done"|"skipped","delivery_status": "pending"|"sent"|"failed","expense_category": "food"|"vet"|"medicine"|"grooming"|"accessories"|"other","health_kind": "allergy"|"condition"|"vaccine"|"visit","member_role": "owner"|"caregiver"|"viewer","pet_sex": "female"|"male"|"unknown","pet_species": "dog"|"cat"|"other","reminder_channel": "push"|"email","repeat_from": "scheduled"|"completed","repeat_unit": "day"|"week"|"month"|"year","symptom_kind": "vomit"|"diarrhea"|"no_appetite"|"low_energy"|"itching"|"cough"|"limp"|"other"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "care_kind": ["vaccine", "deworming", "antiparasitic", "bath", "grooming", "medication", "vet_visit", "other"],"care_status": ["pending", "done", "skipped"],"delivery_status": ["pending", "sent", "failed"],"expense_category": ["food", "vet", "medicine", "grooming", "accessories", "other"],"health_kind": ["allergy", "condition", "vaccine", "visit"],"member_role": ["owner", "caregiver", "viewer"],"pet_sex": ["female", "male", "unknown"],"pet_species": ["dog", "cat", "other"],"reminder_channel": ["push", "email"],"repeat_from": ["scheduled", "completed"],"repeat_unit": ["day", "week", "month", "year"],"symptom_kind": ["vomit", "diarrhea", "no_appetite", "low_energy", "itching", "cough", "limp", "other"]
          }
        }
} as const
