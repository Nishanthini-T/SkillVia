--
-- PostgreSQL database dump
--


-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET search_path = public;
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--



DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: activity_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.activity_events (
    activity_id bigint NOT NULL,
    user_id bigint NOT NULL,
    actor_id bigint,
    event_type character varying(50) NOT NULL,
    entity_type character varying(50),
    entity_id bigint,
    description text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: activity_events_activity_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.activity_events ALTER COLUMN activity_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.activity_events_activity_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: connections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.connections (
    connection_id bigint NOT NULL,
    sender_id bigint NOT NULL,
    receiver_id bigint NOT NULL,
    status character varying(15) DEFAULT 'PENDING'::character varying,
    request_message text,
    requested_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    responded_at timestamp with time zone,
    connected_at timestamp with time zone,
    CONSTRAINT connections_status_check CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'ACCEPTED'::character varying, 'DECLINED'::character varying, 'CANCELLED'::character varying, 'REMOVED'::character varying])::text[]))),
    CONSTRAINT no_self_connection CHECK ((sender_id <> receiver_id))
);


--
-- Name: connections_connection_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.connections ALTER COLUMN connection_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.connections_connection_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: conversation_participants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.conversation_participants (
    participant_id bigint NOT NULL,
    conversation_id bigint NOT NULL,
    user_id bigint NOT NULL,
    is_pinned boolean DEFAULT false,
    last_read_at timestamp with time zone,
    joined_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: conversation_participants_participant_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.conversation_participants ALTER COLUMN participant_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.conversation_participants_participant_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: conversations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.conversations (
    conversation_id bigint NOT NULL,
    user1_id bigint NOT NULL,
    user2_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT valid_conversation_users CHECK ((user1_id < user2_id))
);


--
-- Name: conversations_conversation_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.conversations ALTER COLUMN conversation_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.conversations_conversation_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: exchange_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exchange_sessions (
    session_id bigint NOT NULL,
    organizer_id bigint NOT NULL,
    participant_id bigint NOT NULL,
    skill_id bigint NOT NULL,
    exchange_type character varying(10) NOT NULL,
    title character varying(150) NOT NULL,
    description text,
    scheduled_date date NOT NULL,
    start_time time without time zone NOT NULL,
    duration_minutes integer NOT NULL,
    meeting_platform character varying(50),
    meeting_link text,
    contact_information character varying(150),
    status character varying(20) DEFAULT 'SCHEDULED'::character varying,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    completed_at timestamp with time zone,
    CONSTRAINT different_session_users CHECK ((organizer_id <> participant_id)),
    CONSTRAINT exchange_sessions_duration_minutes_check CHECK ((duration_minutes = ANY (ARRAY[30, 45, 60, 90]))),
    CONSTRAINT exchange_sessions_exchange_type_check CHECK (((exchange_type)::text = ANY ((ARRAY['LEARNING'::character varying, 'TEACHING'::character varying])::text[]))),
    CONSTRAINT exchange_sessions_status_check CHECK (((status)::text = ANY ((ARRAY['SCHEDULED'::character varying, 'CONFIRMED'::character varying, 'IN_PROGRESS'::character varying, 'COMPLETED'::character varying, 'CANCELLED'::character varying, 'RESCHEDULED'::character varying])::text[])))
);


--
-- Name: exchange_sessions_session_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.exchange_sessions ALTER COLUMN session_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.exchange_sessions_session_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: feedback; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.feedback (
    feedback_id bigint NOT NULL,
    session_id bigint NOT NULL,
    reviewer_id bigint NOT NULL,
    reviewee_id bigint NOT NULL,
    knowledge_rating integer NOT NULL,
    communication_rating integer NOT NULL,
    experience_rating integer NOT NULL,
    punctuality_rating integer NOT NULL,
    cooperation_rating integer NOT NULL,
    overall_rating numeric(2,1) GENERATED ALWAYS AS (((((((knowledge_rating + communication_rating) + experience_rating) + punctuality_rating) + cooperation_rating))::numeric / 5.0)) STORED,
    comments text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT different_feedback_users CHECK ((reviewer_id <> reviewee_id)),
    CONSTRAINT feedback_communication_rating_check CHECK (((communication_rating >= 1) AND (communication_rating <= 5))),
    CONSTRAINT feedback_cooperation_rating_check CHECK (((cooperation_rating >= 1) AND (cooperation_rating <= 5))),
    CONSTRAINT feedback_experience_rating_check CHECK (((experience_rating >= 1) AND (experience_rating <= 5))),
    CONSTRAINT feedback_knowledge_rating_check CHECK (((knowledge_rating >= 1) AND (knowledge_rating <= 5))),
    CONSTRAINT feedback_punctuality_rating_check CHECK (((punctuality_rating >= 1) AND (punctuality_rating <= 5)))
);


--
-- Name: feedback_feedback_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.feedback ALTER COLUMN feedback_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.feedback_feedback_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.messages (
    message_id bigint NOT NULL,
    conversation_id bigint NOT NULL,
    sender_id bigint NOT NULL,
    message_text text NOT NULL,
    sent_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    edited_at timestamp with time zone,
    is_deleted boolean DEFAULT false
);


--
-- Name: messages_message_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.messages ALTER COLUMN message_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.messages_message_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: practice_tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.practice_tasks (
    task_id bigint NOT NULL,
    creator_id bigint NOT NULL,
    assigned_to_id bigint NOT NULL,
    skill_id bigint NOT NULL,
    title character varying(150) NOT NULL,
    description text,
    learning_objectives text,
    difficulty character varying(15),
    assigned_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    due_at timestamp with time zone,
    status character varying(25) DEFAULT 'ASSIGNED'::character varying,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT different_task_users CHECK ((creator_id <> assigned_to_id)),
    CONSTRAINT practice_tasks_difficulty_check CHECK (((difficulty)::text = ANY ((ARRAY['EASY'::character varying, 'MEDIUM'::character varying, 'HARD'::character varying])::text[]))),
    CONSTRAINT practice_tasks_status_check CHECK (((status)::text = ANY ((ARRAY['ASSIGNED'::character varying, 'IN_PROGRESS'::character varying, 'SUBMITTED'::character varying, 'REVISION_REQUESTED'::character varying, 'COMPLETED'::character varying, 'OVERDUE'::character varying, 'CANCELLED'::character varying])::text[])))
);


--
-- Name: practice_tasks_task_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.practice_tasks ALTER COLUMN task_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.practice_tasks_task_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: profile_links; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profile_links (
    link_id bigint NOT NULL,
    user_id bigint NOT NULL,
    link_type character varying(20) NOT NULL,
    url text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT profile_links_link_type_check CHECK (((link_type)::text = ANY ((ARRAY['PORTFOLIO'::character varying, 'LINKEDIN'::character varying, 'GITHUB'::character varying, 'LEETCODE'::character varying, 'HACKERRANK'::character varying])::text[])))
);


--
-- Name: profile_links_link_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.profile_links ALTER COLUMN link_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.profile_links_link_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    profile_id bigint NOT NULL,
    user_id bigint NOT NULL,
    profile_image_url text,
    bio text,
    college_name character varying(150),
    department character varying(100),
    study_year character varying(30),
    location character varying(150),
    interests text,
    learning_goals text,
    preferred_learning_style character varying(100),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: profiles_profile_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.profiles ALTER COLUMN profile_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.profiles_profile_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: session_topics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_topics (
    topic_id bigint NOT NULL,
    session_id bigint NOT NULL,
    topic_name character varying(150) NOT NULL,
    display_order integer DEFAULT 1
);


--
-- Name: session_topics_topic_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.session_topics ALTER COLUMN topic_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.session_topics_topic_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: skill_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.skill_categories (
    category_id bigint NOT NULL,
    category_name character varying(100) NOT NULL,
    description text
);


--
-- Name: skill_categories_category_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.skill_categories ALTER COLUMN category_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.skill_categories_category_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: skills; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.skills (
    skill_id bigint NOT NULL,
    category_id bigint NOT NULL,
    skill_name character varying(100) NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: skills_skill_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.skills ALTER COLUMN skill_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.skills_skill_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: task_resources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_resources (
    resource_id bigint NOT NULL,
    task_id bigint NOT NULL,
    resource_title character varying(150),
    resource_url text NOT NULL,
    resource_type character varying(30),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: task_resources_resource_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.task_resources ALTER COLUMN resource_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.task_resources_resource_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: task_submissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_submissions (
    submission_id bigint NOT NULL,
    task_id bigint NOT NULL,
    user_id bigint NOT NULL,
    attempt_number integer DEFAULT 1 NOT NULL,
    submission_text text,
    work_url text,
    github_url text,
    demo_url text,
    additional_comments text,
    status character varying(25) DEFAULT 'SUBMITTED'::character varying,
    submitted_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    reviewed_by bigint,
    review_comments text,
    score numeric(5,2),
    reviewed_at timestamp with time zone,
    CONSTRAINT task_submissions_attempt_number_check CHECK ((attempt_number > 0)),
    CONSTRAINT task_submissions_score_check CHECK (((score >= (0)::numeric) AND (score <= (100)::numeric))),
    CONSTRAINT task_submissions_status_check CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'SUBMITTED'::character varying, 'APPROVED'::character varying, 'REVISION_REQUESTED'::character varying])::text[])))
);


--
-- Name: task_submissions_submission_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.task_submissions ALTER COLUMN submission_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.task_submissions_submission_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: user_availability; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_availability (
    availability_id bigint NOT NULL,
    user_id bigint NOT NULL,
    available_day character varying(15) NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    availability_status character varying(15) DEFAULT 'AVAILABLE'::character varying,
    CONSTRAINT user_availability_availability_status_check CHECK (((availability_status)::text = ANY ((ARRAY['AVAILABLE'::character varying, 'UNAVAILABLE'::character varying])::text[]))),
    CONSTRAINT user_availability_available_day_check CHECK (((available_day)::text = ANY ((ARRAY['MONDAY'::character varying, 'TUESDAY'::character varying, 'WEDNESDAY'::character varying, 'THURSDAY'::character varying, 'FRIDAY'::character varying, 'SATURDAY'::character varying, 'SUNDAY'::character varying])::text[]))),
    CONSTRAINT valid_availability_time CHECK ((end_time > start_time))
);


--
-- Name: user_availability_availability_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.user_availability ALTER COLUMN availability_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.user_availability_availability_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: user_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_preferences (
    preference_id bigint NOT NULL,
    user_id bigint NOT NULL,
    learning_mode character varying(10) DEFAULT 'ONLINE'::character varying,
    session_duration integer DEFAULT 60,
    communication_platform character varying(50),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT user_preferences_learning_mode_check CHECK (((learning_mode)::text = ANY ((ARRAY['ONLINE'::character varying, 'OFFLINE'::character varying, 'BOTH'::character varying])::text[]))),
    CONSTRAINT user_preferences_session_duration_check CHECK ((session_duration = ANY (ARRAY[30, 45, 60, 90])))
);


--
-- Name: user_preferences_preference_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.user_preferences ALTER COLUMN preference_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.user_preferences_preference_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: user_skills; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_skills (
    user_skill_id bigint NOT NULL,
    user_id bigint NOT NULL,
    skill_id bigint NOT NULL,
    skill_type character varying(10) NOT NULL,
    proficiency_level character varying(20) NOT NULL,
    description text,
    progress_percentage integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT user_skills_proficiency_level_check CHECK (((proficiency_level)::text = ANY ((ARRAY['BEGINNER'::character varying, 'INTERMEDIATE'::character varying, 'ADVANCED'::character varying])::text[]))),
    CONSTRAINT user_skills_progress_percentage_check CHECK (((progress_percentage >= 0) AND (progress_percentage <= 100))),
    CONSTRAINT user_skills_skill_type_check CHECK (((skill_type)::text = ANY ((ARRAY['TEACH'::character varying, 'LEARN'::character varying])::text[])))
);


--
-- Name: user_skills_user_skill_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.user_skills ALTER COLUMN user_skill_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.user_skills_user_skill_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    user_id bigint NOT NULL,
    user_code character varying(20),
    full_name character varying(100) NOT NULL,
    email character varying(150) NOT NULL,
    password_hash character varying(255) NOT NULL,
    participation_type character varying(10) NOT NULL,
    is_active boolean DEFAULT true,
    token_version integer NOT NULL DEFAULT 0,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT users_participation_type_check CHECK (((participation_type)::text = ANY ((ARRAY['LEARN'::character varying, 'TEACH'::character varying, 'BOTH'::character varying])::text[])))
);


--
-- Name: users_user_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.users ALTER COLUMN user_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.users_user_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: activity_events activity_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_events
    ADD CONSTRAINT activity_events_pkey PRIMARY KEY (activity_id);


--
-- Name: connections connections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.connections
    ADD CONSTRAINT connections_pkey PRIMARY KEY (connection_id);


--
-- Name: conversation_participants conversation_participants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversation_participants
    ADD CONSTRAINT conversation_participants_pkey PRIMARY KEY (participant_id);


--
-- Name: conversations conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_pkey PRIMARY KEY (conversation_id);


--
-- Name: exchange_sessions exchange_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exchange_sessions
    ADD CONSTRAINT exchange_sessions_pkey PRIMARY KEY (session_id);


--
-- Name: feedback feedback_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT feedback_pkey PRIMARY KEY (feedback_id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (message_id);


--
-- Name: practice_tasks practice_tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.practice_tasks
    ADD CONSTRAINT practice_tasks_pkey PRIMARY KEY (task_id);


--
-- Name: profile_links profile_links_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_links
    ADD CONSTRAINT profile_links_pkey PRIMARY KEY (link_id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (profile_id);


--
-- Name: profiles profiles_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_user_id_key UNIQUE (user_id);


--
-- Name: session_topics session_topics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_topics
    ADD CONSTRAINT session_topics_pkey PRIMARY KEY (topic_id);


--
-- Name: skill_categories skill_categories_category_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.skill_categories
    ADD CONSTRAINT skill_categories_category_name_key UNIQUE (category_name);


--
-- Name: skill_categories skill_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.skill_categories
    ADD CONSTRAINT skill_categories_pkey PRIMARY KEY (category_id);


--
-- Name: skills skills_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.skills
    ADD CONSTRAINT skills_pkey PRIMARY KEY (skill_id);


--
-- Name: task_resources task_resources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_resources
    ADD CONSTRAINT task_resources_pkey PRIMARY KEY (resource_id);


--
-- Name: task_submissions task_submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_submissions
    ADD CONSTRAINT task_submissions_pkey PRIMARY KEY (submission_id);


--
-- Name: conversations unique_conversation; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT unique_conversation UNIQUE (user1_id, user2_id);


--
-- Name: conversation_participants unique_conversation_participant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversation_participants
    ADD CONSTRAINT unique_conversation_participant UNIQUE (conversation_id, user_id);


--
-- Name: feedback unique_session_review; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT unique_session_review UNIQUE (session_id, reviewer_id);


--
-- Name: skills unique_skill_per_category; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.skills
    ADD CONSTRAINT unique_skill_per_category UNIQUE (category_id, skill_name);


--
-- Name: task_submissions unique_submission_attempt; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_submissions
    ADD CONSTRAINT unique_submission_attempt UNIQUE (task_id, user_id, attempt_number);


--
-- Name: profile_links unique_user_link_type; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_links
    ADD CONSTRAINT unique_user_link_type UNIQUE (user_id, link_type);


--
-- Name: user_skills unique_user_skill_type; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_skills
    ADD CONSTRAINT unique_user_skill_type UNIQUE (user_id, skill_id, skill_type);


--
-- Name: user_availability user_availability_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_availability
    ADD CONSTRAINT user_availability_pkey PRIMARY KEY (availability_id);


--
-- Name: user_preferences user_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_preferences
    ADD CONSTRAINT user_preferences_pkey PRIMARY KEY (preference_id);


--
-- Name: user_preferences user_preferences_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_preferences
    ADD CONSTRAINT user_preferences_user_id_key UNIQUE (user_id);


--
-- Name: user_skills user_skills_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_skills
    ADD CONSTRAINT user_skills_pkey PRIMARY KEY (user_skill_id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (user_id);


--
-- Name: users users_user_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_user_code_key UNIQUE (user_code);


--
-- Name: idx_activity_user_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_activity_user_created ON public.activity_events USING btree (user_id, created_at DESC);


--
-- Name: idx_messages_conversation_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_conversation_time ON public.messages USING btree (conversation_id, sent_at);


--
-- Name: unique_connection_pair; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX unique_connection_pair ON public.connections USING btree (LEAST(sender_id, receiver_id), GREATEST(sender_id, receiver_id));


--
-- Name: activity_events fk_activity_actor; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_events
    ADD CONSTRAINT fk_activity_actor FOREIGN KEY (actor_id) REFERENCES public.users(user_id) ON DELETE SET NULL;


--
-- Name: activity_events fk_activity_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_events
    ADD CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: user_availability fk_availability_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_availability
    ADD CONSTRAINT fk_availability_user FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: connections fk_connection_receiver; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.connections
    ADD CONSTRAINT fk_connection_receiver FOREIGN KEY (receiver_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: connections fk_connection_sender; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.connections
    ADD CONSTRAINT fk_connection_sender FOREIGN KEY (sender_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: conversations fk_conversation_user1; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT fk_conversation_user1 FOREIGN KEY (user1_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: conversations fk_conversation_user2; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT fk_conversation_user2 FOREIGN KEY (user2_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: feedback fk_feedback_reviewee; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT fk_feedback_reviewee FOREIGN KEY (reviewee_id) REFERENCES public.users(user_id);


--
-- Name: feedback fk_feedback_reviewer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT fk_feedback_reviewer FOREIGN KEY (reviewer_id) REFERENCES public.users(user_id);


--
-- Name: feedback fk_feedback_session; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT fk_feedback_session FOREIGN KEY (session_id) REFERENCES public.exchange_sessions(session_id) ON DELETE CASCADE;


--
-- Name: messages fk_message_participant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT fk_message_participant FOREIGN KEY (conversation_id, sender_id) REFERENCES public.conversation_participants(conversation_id, user_id) ON DELETE CASCADE;


--
-- Name: conversation_participants fk_participant_conversation; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversation_participants
    ADD CONSTRAINT fk_participant_conversation FOREIGN KEY (conversation_id) REFERENCES public.conversations(conversation_id) ON DELETE CASCADE;


--
-- Name: conversation_participants fk_participant_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversation_participants
    ADD CONSTRAINT fk_participant_user FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: user_preferences fk_preferences_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_preferences
    ADD CONSTRAINT fk_preferences_user FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: profile_links fk_profile_links_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_links
    ADD CONSTRAINT fk_profile_links_users FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: profiles fk_profiles_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT fk_profiles_users FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: task_resources fk_resource_task; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_resources
    ADD CONSTRAINT fk_resource_task FOREIGN KEY (task_id) REFERENCES public.practice_tasks(task_id) ON DELETE CASCADE;


--
-- Name: exchange_sessions fk_session_organizer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exchange_sessions
    ADD CONSTRAINT fk_session_organizer FOREIGN KEY (organizer_id) REFERENCES public.users(user_id);


--
-- Name: exchange_sessions fk_session_participant; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exchange_sessions
    ADD CONSTRAINT fk_session_participant FOREIGN KEY (participant_id) REFERENCES public.users(user_id);


--
-- Name: exchange_sessions fk_session_skill; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exchange_sessions
    ADD CONSTRAINT fk_session_skill FOREIGN KEY (skill_id) REFERENCES public.skills(skill_id);


--
-- Name: skills fk_skills_category; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.skills
    ADD CONSTRAINT fk_skills_category FOREIGN KEY (category_id) REFERENCES public.skill_categories(category_id);


--
-- Name: task_submissions fk_submission_reviewer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_submissions
    ADD CONSTRAINT fk_submission_reviewer FOREIGN KEY (reviewed_by) REFERENCES public.users(user_id);


--
-- Name: task_submissions fk_submission_task; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_submissions
    ADD CONSTRAINT fk_submission_task FOREIGN KEY (task_id) REFERENCES public.practice_tasks(task_id) ON DELETE CASCADE;


--
-- Name: task_submissions fk_submission_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_submissions
    ADD CONSTRAINT fk_submission_user FOREIGN KEY (user_id) REFERENCES public.users(user_id);


--
-- Name: practice_tasks fk_task_assignee; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.practice_tasks
    ADD CONSTRAINT fk_task_assignee FOREIGN KEY (assigned_to_id) REFERENCES public.users(user_id);


--
-- Name: practice_tasks fk_task_creator; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.practice_tasks
    ADD CONSTRAINT fk_task_creator FOREIGN KEY (creator_id) REFERENCES public.users(user_id);


--
-- Name: practice_tasks fk_task_skill; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.practice_tasks
    ADD CONSTRAINT fk_task_skill FOREIGN KEY (skill_id) REFERENCES public.skills(skill_id);


--
-- Name: session_topics fk_topic_session; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_topics
    ADD CONSTRAINT fk_topic_session FOREIGN KEY (session_id) REFERENCES public.exchange_sessions(session_id) ON DELETE CASCADE;


--
-- Name: user_skills fk_user_skills_skill; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_skills
    ADD CONSTRAINT fk_user_skills_skill FOREIGN KEY (skill_id) REFERENCES public.skills(skill_id);


--
-- Name: user_skills fk_user_skills_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_skills
    ADD CONSTRAINT fk_user_skills_user FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--


