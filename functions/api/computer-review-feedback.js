SELECT type, name FROM sqlite_master WHERE tbl_name = 'computer_review_feedback' AND name NOT LIKE 'sqlite_%';
type	name
table	computer_review_feedback
index	computer_review_one_poll
index	computer_review_one_comment_per_model
index	computer_review_moderation
Response time 731ms, query time 0.11ms

