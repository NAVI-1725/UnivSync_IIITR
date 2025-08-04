-- Apply security configurations only
UPDATE auth.config SET value = '300' WHERE parameter = 'otp_exp_in';
UPDATE auth.config SET value = 'true' WHERE parameter = 'password_min_length';