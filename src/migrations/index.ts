import * as migration_20260918_151419_initial from './20260918_151419_initial';
import * as migration_20261006_154441_content_model from './20261006_154441_content_model';
import * as migration_20261006_200758_donate_link from './20261006_200758_donate_link';
import * as migration_20261006_215900_page_photo_size from './20261006_215900_page_photo_size';
import * as migration_20261006_215950_folders_and_authors_schema from './20261006_215950_folders_and_authors_schema';
import * as migration_20261006_215955_rentals_checklist_schema from './20261006_215955_rentals_checklist_schema';
import * as migration_20261006_220000_system_pages from './20261006_220000_system_pages';
import * as migration_20261007_133341_map_link_default from './20261007_133341_map_link_default';
import * as migration_20261007_140000_fix_map_link from './20261007_140000_fix_map_link';
import * as migration_20261116_210021_board_todo_list from './20261116_210021_board_todo_list';
import * as migration_20261127_220000_parking_map from './20261127_220000_parking_map';
import * as migration_20261130_193447_donate_options from './20261130_193447_donate_options';
import * as migration_20261130_193529_drop_old_donate_fields from './20261130_193529_drop_old_donate_fields';
import * as migration_20261202_200354_board_roles from './20261202_200354_board_roles';
import * as migration_20261202_200433_drop_old_role from './20261202_200433_drop_old_role';
import * as migration_20261202_210750_treasurer_role from './20261202_210750_treasurer_role';
import * as migration_20261203_172350_lock_box_code from './20261203_172350_lock_box_code';
import * as migration_20261203_174807_rental_record from './20261203_174807_rental_record';
import * as migration_20261203_192051_calendar_check from './20261203_192051_calendar_check';
import * as migration_20261203_203807_event_times from './20261203_203807_event_times';
import * as migration_20261203_210938_full_day from './20261203_210938_full_day';
import * as migration_20261204_031019_user_guide from './20261204_031019_user_guide';
import * as migration_20261204_031050_user_guide_edited_by from './20261204_031050_user_guide_edited_by';
import * as migration_20261204_031100_user_guide_content from './20261204_031100_user_guide_content';
import * as migration_20261204_142048_rental_steps_guide from './20261204_142048_rental_steps_guide';
import * as migration_20261204_151507_step_handlers from './20261204_151507_step_handlers';
import * as migration_20261204_151532_step_handlers_drop_columns from './20261204_151532_step_handlers_drop_columns';
import * as migration_20261207_015001_setup_times_guide from './20261207_015001_setup_times_guide';
import * as migration_20261207_024041_pa_question_guide from './20261207_024041_pa_question_guide';
import * as migration_20261207_144627_forgot_password_guide from './20261207_144627_forgot_password_guide';
import * as migration_20261207_194347_check_destroyed_option from './20261207_194347_check_destroyed_option';
import * as migration_20261207_201619_merge_check_destroyed from './20261207_201619_merge_check_destroyed';
import * as migration_20261208_224543_rental_rules from './20261208_224543_rental_rules';
import * as migration_20261208_232631_folders_and_authors from './20261208_232631_folders_and_authors';
import * as migration_20261209_005734_step5_access_and_sent from './20261209_005734_step5_access_and_sent';
import * as migration_20261209_032143_hall_checks_and_checklist from './20261209_032143_hall_checks_and_checklist';
import * as migration_20261209_044205_listing_and_rental_emails from './20261209_044205_listing_and_rental_emails';
import * as migration_20261209_135110_duty_for_anyone_and_received_email from './20261209_135110_duty_for_anyone_and_received_email';
import * as migration_20261209_210615_event_title from './20261209_210615_event_title';
import * as migration_20261209_210715_calendar_check_into_workflow from './20261209_210715_calendar_check_into_workflow';
import * as migration_20261209_230000_member_invites_guide from './20261209_230000_member_invites_guide';
import * as migration_20261210_010000_links_and_photos_guide from './20261210_010000_links_and_photos_guide';
import * as migration_20261210_150000_guide_checkers_maintainer from './20261210_150000_guide_checkers_maintainer';
import * as migration_20261210_190000_guide_backups from './20261210_190000_guide_backups';
import * as migration_20261216_195434_suggestions_tables from './20261216_195434_suggestions_tables';
import * as migration_20261216_195435_board_suggestions from './20261216_195435_board_suggestions';
import * as migration_20261216_210000_agreement_and_dimensions from './20261216_210000_agreement_and_dimensions';
import * as migration_20261216_230000_remove_news_page from './20261216_230000_remove_news_page';
import * as migration_20261217_000000_request_a_date_page from './20261217_000000_request_a_date_page';
import * as migration_20261217_010000_rent_online from './20261217_010000_rent_online';
import * as migration_20261217_020000_pa_video from './20261217_020000_pa_video';
import * as migration_20261217_030000_pa_video_email from './20261217_030000_pa_video_email';
import * as migration_20261217_040000_checkers_in_members_guide from './20261217_040000_checkers_in_members_guide';
import * as migration_20261217_050000_privacy_page from './20261217_050000_privacy_page';
import * as migration_20261217_060000_backups_kept_a_year from './20261217_060000_backups_kept_a_year';
import * as migration_20261217_070000_rent_check_guide from './20261217_070000_rent_check_guide';
import * as migration_20261221_010000_documents_2027 from './20261221_010000_documents_2027';
import * as migration_20261221_020000_documents_2027_v2 from './20261221_020000_documents_2027_v2';
import * as migration_20261221_030000_date_available_email from './20261221_030000_date_available_email';
import * as migration_20261221_040000_rental_thank_you from './20261221_040000_rental_thank_you';
import * as migration_20261221_050000_handler_default_guide from './20261221_050000_handler_default_guide';
import * as migration_20261221_060000_capital_plan from './20261221_060000_capital_plan';
import * as migration_20261221_070000_end_of_rental_steps from './20261221_070000_end_of_rental_steps';
import * as migration_20261221_080000_link_preview_guide from './20261221_080000_link_preview_guide';
import * as migration_20261228_155345_suggestions from './20261228_155345_suggestions';
import * as migration_20261228_160000_suggestions_guide from './20261228_160000_suggestions_guide';
import * as migration_20261230_090000_scheduler_group_guide from './20261230_090000_scheduler_group_guide';

export const migrations = [
  {
    up: migration_20260918_151419_initial.up,
    down: migration_20260918_151419_initial.down,
    name: '20260918_151419_initial',
  },
  {
    up: migration_20261006_154441_content_model.up,
    down: migration_20261006_154441_content_model.down,
    name: '20261006_154441_content_model',
  },
  {
    up: migration_20261006_200758_donate_link.up,
    down: migration_20261006_200758_donate_link.down,
    name: '20261006_200758_donate_link',
  },
  {
    up: migration_20261006_215900_page_photo_size.up,
    down: migration_20261006_215900_page_photo_size.down,
    name: '20261006_215900_page_photo_size',
  },
  {
    up: migration_20261006_215950_folders_and_authors_schema.up,
    down: migration_20261006_215950_folders_and_authors_schema.down,
    name: '20261006_215950_folders_and_authors_schema',
  },
  {
    up: migration_20261006_215955_rentals_checklist_schema.up,
    down: migration_20261006_215955_rentals_checklist_schema.down,
    name: '20261006_215955_rentals_checklist_schema',
  },
  {
    up: migration_20261006_220000_system_pages.up,
    down: migration_20261006_220000_system_pages.down,
    name: '20261006_220000_system_pages',
  },
  {
    up: migration_20261007_133341_map_link_default.up,
    down: migration_20261007_133341_map_link_default.down,
    name: '20261007_133341_map_link_default',
  },
  {
    up: migration_20261007_140000_fix_map_link.up,
    down: migration_20261007_140000_fix_map_link.down,
    name: '20261007_140000_fix_map_link',
  },
  {
    up: migration_20261116_210021_board_todo_list.up,
    down: migration_20261116_210021_board_todo_list.down,
    name: '20261116_210021_board_todo_list',
  },
  {
    up: migration_20261127_220000_parking_map.up,
    down: migration_20261127_220000_parking_map.down,
    name: '20261127_220000_parking_map',
  },
  {
    up: migration_20261130_193447_donate_options.up,
    down: migration_20261130_193447_donate_options.down,
    name: '20261130_193447_donate_options',
  },
  {
    up: migration_20261130_193529_drop_old_donate_fields.up,
    down: migration_20261130_193529_drop_old_donate_fields.down,
    name: '20261130_193529_drop_old_donate_fields',
  },
  {
    up: migration_20261202_200354_board_roles.up,
    down: migration_20261202_200354_board_roles.down,
    name: '20261202_200354_board_roles',
  },
  {
    up: migration_20261202_200433_drop_old_role.up,
    down: migration_20261202_200433_drop_old_role.down,
    name: '20261202_200433_drop_old_role',
  },
  {
    up: migration_20261202_210750_treasurer_role.up,
    down: migration_20261202_210750_treasurer_role.down,
    name: '20261202_210750_treasurer_role',
  },
  {
    up: migration_20261203_172350_lock_box_code.up,
    down: migration_20261203_172350_lock_box_code.down,
    name: '20261203_172350_lock_box_code',
  },
  {
    up: migration_20261203_174807_rental_record.up,
    down: migration_20261203_174807_rental_record.down,
    name: '20261203_174807_rental_record',
  },
  {
    up: migration_20261203_192051_calendar_check.up,
    down: migration_20261203_192051_calendar_check.down,
    name: '20261203_192051_calendar_check',
  },
  {
    up: migration_20261203_203807_event_times.up,
    down: migration_20261203_203807_event_times.down,
    name: '20261203_203807_event_times',
  },
  {
    up: migration_20261203_210938_full_day.up,
    down: migration_20261203_210938_full_day.down,
    name: '20261203_210938_full_day',
  },
  {
    up: migration_20261204_031019_user_guide.up,
    down: migration_20261204_031019_user_guide.down,
    name: '20261204_031019_user_guide',
  },
  {
    up: migration_20261204_031050_user_guide_edited_by.up,
    down: migration_20261204_031050_user_guide_edited_by.down,
    name: '20261204_031050_user_guide_edited_by',
  },
  {
    up: migration_20261204_031100_user_guide_content.up,
    down: migration_20261204_031100_user_guide_content.down,
    name: '20261204_031100_user_guide_content',
  },
  {
    up: migration_20261204_142048_rental_steps_guide.up,
    down: migration_20261204_142048_rental_steps_guide.down,
    name: '20261204_142048_rental_steps_guide',
  },
  {
    up: migration_20261204_151507_step_handlers.up,
    down: migration_20261204_151507_step_handlers.down,
    name: '20261204_151507_step_handlers',
  },
  {
    up: migration_20261204_151532_step_handlers_drop_columns.up,
    down: migration_20261204_151532_step_handlers_drop_columns.down,
    name: '20261204_151532_step_handlers_drop_columns',
  },
  {
    up: migration_20261207_015001_setup_times_guide.up,
    down: migration_20261207_015001_setup_times_guide.down,
    name: '20261207_015001_setup_times_guide',
  },
  {
    up: migration_20261207_024041_pa_question_guide.up,
    down: migration_20261207_024041_pa_question_guide.down,
    name: '20261207_024041_pa_question_guide',
  },
  {
    up: migration_20261207_144627_forgot_password_guide.up,
    down: migration_20261207_144627_forgot_password_guide.down,
    name: '20261207_144627_forgot_password_guide',
  },
  {
    up: migration_20261207_194347_check_destroyed_option.up,
    down: migration_20261207_194347_check_destroyed_option.down,
    name: '20261207_194347_check_destroyed_option',
  },
  {
    up: migration_20261207_201619_merge_check_destroyed.up,
    down: migration_20261207_201619_merge_check_destroyed.down,
    name: '20261207_201619_merge_check_destroyed',
  },
  {
    up: migration_20261208_224543_rental_rules.up,
    down: migration_20261208_224543_rental_rules.down,
    name: '20261208_224543_rental_rules',
  },
  {
    up: migration_20261208_232631_folders_and_authors.up,
    down: migration_20261208_232631_folders_and_authors.down,
    name: '20261208_232631_folders_and_authors',
  },
  {
    up: migration_20261209_005734_step5_access_and_sent.up,
    down: migration_20261209_005734_step5_access_and_sent.down,
    name: '20261209_005734_step5_access_and_sent',
  },
  {
    up: migration_20261209_032143_hall_checks_and_checklist.up,
    down: migration_20261209_032143_hall_checks_and_checklist.down,
    name: '20261209_032143_hall_checks_and_checklist',
  },
  {
    up: migration_20261209_044205_listing_and_rental_emails.up,
    down: migration_20261209_044205_listing_and_rental_emails.down,
    name: '20261209_044205_listing_and_rental_emails',
  },
  {
    up: migration_20261209_135110_duty_for_anyone_and_received_email.up,
    down: migration_20261209_135110_duty_for_anyone_and_received_email.down,
    name: '20261209_135110_duty_for_anyone_and_received_email',
  },
  {
    up: migration_20261209_210615_event_title.up,
    down: migration_20261209_210615_event_title.down,
    name: '20261209_210615_event_title',
  },
  {
    up: migration_20261209_210715_calendar_check_into_workflow.up,
    down: migration_20261209_210715_calendar_check_into_workflow.down,
    name: '20261209_210715_calendar_check_into_workflow',
  },
  {
    up: migration_20261209_230000_member_invites_guide.up,
    down: migration_20261209_230000_member_invites_guide.down,
    name: '20261209_230000_member_invites_guide',
  },
  {
    up: migration_20261210_010000_links_and_photos_guide.up,
    down: migration_20261210_010000_links_and_photos_guide.down,
    name: '20261210_010000_links_and_photos_guide',
  },
  {
    up: migration_20261210_150000_guide_checkers_maintainer.up,
    down: migration_20261210_150000_guide_checkers_maintainer.down,
    name: '20261210_150000_guide_checkers_maintainer',
  },
  {
    up: migration_20261210_190000_guide_backups.up,
    down: migration_20261210_190000_guide_backups.down,
    name: '20261210_190000_guide_backups',
  },
  {
    up: migration_20261216_195434_suggestions_tables.up,
    down: migration_20261216_195434_suggestions_tables.down,
    name: '20261216_195434_suggestions_tables',
  },
  {
    up: migration_20261216_195435_board_suggestions.up,
    down: migration_20261216_195435_board_suggestions.down,
    name: '20261216_195435_board_suggestions',
  },
  {
    up: migration_20261216_210000_agreement_and_dimensions.up,
    down: migration_20261216_210000_agreement_and_dimensions.down,
    name: '20261216_210000_agreement_and_dimensions',
  },
  {
    up: migration_20261216_230000_remove_news_page.up,
    down: migration_20261216_230000_remove_news_page.down,
    name: '20261216_230000_remove_news_page',
  },
  {
    up: migration_20261217_000000_request_a_date_page.up,
    down: migration_20261217_000000_request_a_date_page.down,
    name: '20261217_000000_request_a_date_page',
  },
  {
    up: migration_20261217_010000_rent_online.up,
    down: migration_20261217_010000_rent_online.down,
    name: '20261217_010000_rent_online',
  },
  {
    up: migration_20261217_020000_pa_video.up,
    down: migration_20261217_020000_pa_video.down,
    name: '20261217_020000_pa_video',
  },
  {
    up: migration_20261217_030000_pa_video_email.up,
    down: migration_20261217_030000_pa_video_email.down,
    name: '20261217_030000_pa_video_email',
  },
  {
    up: migration_20261217_040000_checkers_in_members_guide.up,
    down: migration_20261217_040000_checkers_in_members_guide.down,
    name: '20261217_040000_checkers_in_members_guide',
  },
  {
    up: migration_20261217_050000_privacy_page.up,
    down: migration_20261217_050000_privacy_page.down,
    name: '20261217_050000_privacy_page',
  },
  {
    up: migration_20261217_060000_backups_kept_a_year.up,
    down: migration_20261217_060000_backups_kept_a_year.down,
    name: '20261217_060000_backups_kept_a_year',
  },
  {
    up: migration_20261217_070000_rent_check_guide.up,
    down: migration_20261217_070000_rent_check_guide.down,
    name: '20261217_070000_rent_check_guide',
  },
  {
    up: migration_20261221_010000_documents_2027.up,
    down: migration_20261221_010000_documents_2027.down,
    name: '20261221_010000_documents_2027',
  },
  {
    up: migration_20261221_020000_documents_2027_v2.up,
    down: migration_20261221_020000_documents_2027_v2.down,
    name: '20261221_020000_documents_2027_v2',
  },
  {
    up: migration_20261221_030000_date_available_email.up,
    down: migration_20261221_030000_date_available_email.down,
    name: '20261221_030000_date_available_email',
  },
  {
    up: migration_20261221_040000_rental_thank_you.up,
    down: migration_20261221_040000_rental_thank_you.down,
    name: '20261221_040000_rental_thank_you',
  },
  {
    up: migration_20261221_050000_handler_default_guide.up,
    down: migration_20261221_050000_handler_default_guide.down,
    name: '20261221_050000_handler_default_guide',
  },
  {
    up: migration_20261221_060000_capital_plan.up,
    down: migration_20261221_060000_capital_plan.down,
    name: '20261221_060000_capital_plan',
  },
  {
    up: migration_20261221_070000_end_of_rental_steps.up,
    down: migration_20261221_070000_end_of_rental_steps.down,
    name: '20261221_070000_end_of_rental_steps',
  },
  {
    up: migration_20261221_080000_link_preview_guide.up,
    down: migration_20261221_080000_link_preview_guide.down,
    name: '20261221_080000_link_preview_guide',
  },
  {
    up: migration_20261228_155345_suggestions.up,
    down: migration_20261228_155345_suggestions.down,
    name: '20261228_155345_suggestions',
  },
  {
    up: migration_20261228_160000_suggestions_guide.up,
    down: migration_20261228_160000_suggestions_guide.down,
    name: '20261228_160000_suggestions_guide',
  },
  {
    up: migration_20261230_090000_scheduler_group_guide.up,
    down: migration_20261230_090000_scheduler_group_guide.down,
    name: '20261230_090000_scheduler_group_guide',
  },
];
