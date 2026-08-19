export interface Login {
    login: string
    password: string
}
export interface SessionData {
    token: string
    user: UserAccount
}

export interface School {
    id: number
    name: string
    campus: string
    address: string
    logo_path: string
}
export interface UserAccount {
    id: number
    name: string
    lastname: string
    title: string
    email?: string
    username?: string | undefined
    password?: string
    role: Role
    school?: School
    school_id: number | null
    active: boolean
    permissions?: TeacherPermission[];
}
export interface Role {
    id: number
    name: string
    slug: string
}

export interface EducationalLevel {
    id: number;
    name: string;
}

export interface GroupGrade {
    id: number;
    name: string;
    order: number;
}

export interface Group {
    id: number;
    grade?: GroupGrade | null;
    section: string;
    full_group: string;
    educational_level: EducationalLevel;
    school_year: SchoolYear | null;
    tutor?: Teacher;
    students?: Student[];
}

export interface Tutor {
    name: string;
    lastname: string;
    username: string;
    email: string;
}

export interface Diploma {
    id: number | string;
    title: string;
    studentName: string;
    average: string;
    schoolName: string;
    schoolLogo: string | null;
    academic_period: AcademicPeriod;
    school_year: SchoolYear | null;
    location: string;
    date: Date | null;
    signatureTitle: string;
    signatureName: string;
    signatureImage: string | null;
    file?: File | null;
    file_path?: string;
    url?: string;
    issued_at: string;
    created_at: string | null;
}

export interface Student {
    id: number;
    name: string;
    lastname: string;
    full_name: string;
    birthday: string;
    gender: string;
    group_id?: number | string;
    photo_url?: string | null;
    grade_average?: string | number | undefined;
    parent_username?: string;
    tutor: Tutor;
    groups?: Group | null;
    diplomas: Diploma[];
    school_id: number | string | null;
}

export interface FamilyUser {
    id: number;
    name: string;
    lastname: string;
    full_name: string;
    email: string;
    generated_username: string;
    temp_password_plain: string;
    last_login_at: string | null;
    has_logged_in: boolean;
    student: Student;
}

export interface Subject {
    id: number;
    name: string;
    educational_level_id: number;
    educational_level: EducationalLevel;
}

export interface SchoolYear {
    id: number;
    name: string;
    start_date: string;
    end_date: string;
    active: boolean;
}

export interface AcademicPeriod {
    id: number;
    school_year_id: number;
    educational_level_id: number;
    name: string;
    start_date: string;
    end_date: string;

    school_year: SchoolYear;
    educational_level: EducationalLevel;
    grading_periods: GradingPeriod[];
}

export interface GradingPeriod {
    id: number;
    name: string;
    academic_period: AcademicPeriod;
    start_date: string;
    end_date: string;
    active: boolean;
}

export interface Assignment {
    group_id: number | string;
    subject_id: number | string;
}

export interface TeacherAssignment {
    id: number;
    group_id: number;
    group: Group | null;
    subject_id: number;
    subject: Subject | null;
}

export interface TeacherPermission {
    id?: number;
    user_id?: number;
    module_name: 'students' | 'parents' | 'sports' | 'honor-roll' | 'upcoming_events' | 'posts' | 'official_comunications' | 'galleries' | 'school_calendar' | 'internal_comunications';
    is_visible: boolean;
    can_add: boolean;
    can_edit: boolean;
    can_delete: boolean;
}

export interface JobPosition {
    id: number
    name: string
    department: string | null
}

export interface Teacher {
    id: number;
    school_id: number;
    user: UserAccount | null;
    name: string;
    lastname: string;
    full_name: string;
    title: 'Dir.' | 'Lic.' | 'Prof.' | 'Ing.' | 'Dr.' | 'Mtr.'
    job_position_id?: number | null
    job_position?: JobPosition | null
    profession: string;
    photo_url: string | null;
    tutored_groups?: Group[];
    assignments?: TeacherAssignment[];
}

export interface InternalComunication {
    id: number
    school_id: number
    created_by: UserAccount | null
    category: 'meeting' | 'general_announcement'
    title: string
    description: string
    event_date: string | null
    location: string | null
    send_reminder: boolean
    status: 'draft' | 'published' | 'scheduled' | 'rescheduled' | 'completed' | 'cancelled' | 'deleted';
    recipients?: UserAccount[]
    created_at: string
    updated_at: string
}

export interface OfficialCommunication {
    id: number
    school_id?: number
    school?: School | null;
    created_by?: number
    title: string
    category: 'Urgente' | 'Información General' | 'Aviso de Evento' | 'Modificación de Calendario'
    adjective_emotion: string | null
    body: string
    requires_signature: boolean
    signed_by?: number | null
    signer?: SignerUser | null
    signature_url?: string | null
    status: 'draft' | 'published' | 'deleted'
    sender?: string
    folio?: string
    created_at?: string | null
    updated_at?: string
    attachments?: CommunicationAttachment[]
}

export interface SignerUser {
    id: number
    name?: string
    lastname?: string
    full_name?: string
    position?: string | null
}

export interface CommunicationAttachment {
    id: number
    name: string
    url: string
    size?: string | null
    mime_type?: string | null
}

export interface Notification {
    id: string;
    user_id: number;
    type: 'official_comunication' | 'internal_comunication' | 'grades' | 'sports' | 'event' | 'post' | 'honor_roll';
    title: string;
    body: string;
    data?: Record<string, any> | null;
    notifiable_type?: string | null;
    notifiable_id?: number | null;
    read_at?: string | null;
    created_at: string;
    updated_at: string;
}

export interface UserFcmToken {
    id: number;
    user_id: number;
    fcm_token: string;
    device_type?: 'web' | 'android' | 'ios';
    device_name?: string;
    last_used_at?: string;
}

export interface EventItem {
    id: number
    school_id: number | string;
    created_by: UserAccount | null
    educational_level_id: number
    group_id?: number | null
    title: string
    description: string
    location_type: 'inside' | 'outside'
    event_date: string
    status: 'scheduled' | 'rescheduled' | 'cancelled' | 'completed'
    reminder_days_before: number
    gallery?: Gallery
    educational_level?: EducationalLevel;
    group?: Group;
    creator?: UserAccount
    created_at: string
    updated_at: string
}

export interface Gallery{
    id: number;
    title: string;
    description?: string;
    category_tag?: string;
    value_tag?: PostTagCatalog;
    emotion_tag?: PostTagCatalog;
    items: GalleryItems[];
    created_at: string
    updated_at: string
    likes_count: number;
    is_liked_by_user?: boolean
}

export interface GalleryItems {
    id: number;
    file_name: string;
    file_url: string;
    type: string;
    created_at: string;
    updated_at: string;
}

export interface PostTagCatalog {
    id: number;
    name: string;
    type: 'emotion' | 'value';
}

export interface Post {
    id: number;
    school_id: number;
    title: string;
    body: string;
    author: UserAccount;
    value_tag?: PostTagCatalog;
    emotion_tag?: PostTagCatalog;
    gallery?: Gallery;
    tagged_students: Student[];
    created_at: string;
    updated_at: string;
}

export interface CalendarEvent {
    id: number
    title: string
    description: string | null
    start: string
    end: string
    type: 'holiday' | 'administrative' | 'vacation' | 'graduation' | 'event'
    icon?: string | null
}

// Sports
export interface Sport {
    id: number;
    name: string;
    category: string;
    icon_path: string | null;
    rules: string | null;
    status: string;
    teams_count: number;
    matches_count: number;
    school_id: number;
    school?: School;
}

export interface SportStage {
    id: number;
    name: string;
}

export interface SportStatDefinition {
    id: number;
    sport_id: number | string;
    sport?: Sport;
    name: string;
    code: string;
    description: string | null;
    data_type: string;
}

export interface StatAssignments {
    name: string;
    code: string;
    description: string;
    data_type: string;
}

export interface SchoolTeam {
    id: number;
    name: string;
    icon_path: string | null;
    coach_id: number | null;
    coach_name: string | null;
    school_id: number;
    sport_id: number;
    school?: School;
    sport?: Sport;
}

export interface EventParticipant {
    id: number;
    sport_event_id: number;
    student_id: number;
    school_team_id: number;
    external_participant_name: string | null;
    external_institution: string | null;
    result_value: number | string | null;
    is_winner: boolean;
    result_position: string;

    sportEvent?: SportEvent;
    schoolTeam?: SchoolTeam;
    student?: Student;
}

export interface SportEvent {
    id: number;
    school_id: number;
    sport_id: number;
    stage_id: number;
    event_date: string;
    is_live: boolean;
    status: 'scheduled' | 'ongoing' | 'completed' | 'cancelled';
    school?: School;
    sport?: Sport;
    stage?: SportStage;
    participants?: EventParticipant[];
}

export interface MatchStatRecord {
    id: number;
    event_id: number;
    team_id: number | null;
    participant_id: number | null;
    stat_definition_id: number;
    value: string | number;
    created_at: string | null;
    team?: SchoolTeam;
    participant?: EventParticipant;
    stat_definition?: SportStatDefinition;
}

export interface MatchEvent {
    id: number;
    match_time: string | null;
    description: string | null;
    stat_name: string | null;
    student_name: string | null;
}

export interface SportLeader {
    id: number;
    statistic_type: string;
    statistic_value: string | number;
    student?: Student;
    sport_name: string | null;
}

export interface SportTeamRanking {
    id: number;
    team?: SchoolTeam;
    games_played: number;
    games_won: number;
    games_drawn: number;
    games_lost: number;
    points: number;
    goals_for: number;
    goals_against: number;
    goal_difference: number;
}