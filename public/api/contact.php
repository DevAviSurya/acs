<?php
/**
 * Contact form endpoint for Attribute Corporate Solutions.
 *
 * Receives POSTed submissions from ContactCta.astro's multi-step form. Both
 * the JS fetch/FormData path and the plain no-JS <form> fallback submit the
 * exact same multipart/form-data shape, so there is only one code path here.
 *
 * RECIPIENT_EMAIL must be kept in sync with `siteConfig.contact.email` in
 * src/config/site.ts — PHP can't import that TypeScript file directly.
 *
 * No persistent rate-limiting is implemented: that needs state (a database
 * or file-based counter) this static host doesn't have. The honeypot field
 * and the submit-timing check below are the only anti-spam measures.
 */

const RECIPIENT_EMAIL = 'contact@attribute.solutions';
const FROM_EMAIL = 'no-reply@attribute.solutions';
const FROM_NAME = 'Attribute Corporate Solutions';
const MIN_SUBMIT_SECONDS = 2;

function wants_json() {
	$accept = $_SERVER['HTTP_ACCEPT'] ?? '';
	return stripos($accept, 'application/json') !== false;
}

function respond_json($status, $body) {
	http_response_code($status);
	header('Content-Type: application/json; charset=utf-8');
	echo json_encode($body);
	exit;
}

function respond_html($status, $title, $message) {
	http_response_code($status);
	header('Content-Type: text/html; charset=utf-8');
	$safeTitle = htmlspecialchars($title, ENT_QUOTES, 'UTF-8');
	$safeMessage = htmlspecialchars($message, ENT_QUOTES, 'UTF-8');
	echo "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>{$safeTitle}</title></head>"
		. "<body style=\"font-family: sans-serif; max-width: 32rem; margin: 4rem auto; padding: 0 1.5rem;\">"
		. "<p>{$safeMessage}</p><p><a href=\"/\">Back to the homepage</a></p></body></html>";
	exit;
}

function fail($status, $message, $errors = []) {
	if (wants_json()) {
		respond_json($status, ['ok' => false, 'message' => $message, 'errors' => $errors]);
	}
	respond_html($status, 'Something went wrong', $message);
}

function succeed() {
	$message = "Thanks — we've got your message and will be in touch shortly.";
	if (wants_json()) {
		respond_json(200, ['ok' => true, 'message' => $message]);
	}
	respond_html(200, 'Message sent', $message);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
	header('Allow: POST');
	fail(405, 'Method not allowed.');
}

$firstName = trim((string) ($_POST['firstName'] ?? ''));
$lastName = trim((string) ($_POST['lastName'] ?? ''));
$company = trim((string) ($_POST['company'] ?? ''));
$email = trim((string) ($_POST['email'] ?? ''));
$phone = trim((string) ($_POST['phone'] ?? ''));
$interest = trim((string) ($_POST['interest'] ?? ''));
$projectMessage = trim((string) ($_POST['message'] ?? ''));
$honeypot = trim((string) ($_POST['contact_hp'] ?? ''));
$startedAt = (string) ($_POST['started_at'] ?? '');
$page = trim((string) ($_POST['page'] ?? ''));

// A filled honeypot means a bot that fills every field it can see. Pretend
// it worked, but never actually send mail.
if ($honeypot !== '') {
	succeed();
}

if ($startedAt !== '') {
	$elapsed = time() - strtotime($startedAt);
	if ($elapsed !== false && $elapsed >= 0 && $elapsed < MIN_SUBMIT_SECONDS) {
		succeed();
	}
}

$errors = [];

if ($firstName === '' || mb_strlen($firstName) > 120) {
	$errors['firstName'] = 'Enter your first name.';
}

if ($lastName === '' || mb_strlen($lastName) > 120) {
	$errors['lastName'] = 'Enter your last name.';
}

// Company is optional on the dedicated contact page's fuller form, but
// ContactCta.astro's compact form still always sends a non-empty value.
if ($company !== '' && mb_strlen($company) > 160) {
	$errors['company'] = 'That company name is too long.';
}

if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
	$errors['email'] = 'Enter a valid email address.';
}

// Phone and interest are both optional, new fields used only by the
// dedicated contact page's form — just sanity-check length when present.
if ($phone !== '' && mb_strlen($phone) > 40) {
	$errors['phone'] = 'That phone number is too long.';
}

if ($interest !== '' && mb_strlen($interest) > 160) {
	$errors['interest'] = 'That selection is too long.';
}

if ($projectMessage === '' || mb_strlen($projectMessage) > 5000) {
	$errors['message'] = 'Tell us a little about your project.';
}

if ($errors) {
	fail(422, 'Please fix the highlighted fields.', $errors);
}

// Strip CR/LF defensively before these are used in mail headers (Subject,
// Reply-To) — a valid email address can't contain them, but belt-and-suspenders.
$email = str_replace(["\r", "\n"], '', $email);
$headerSafeFirstName = str_replace(["\r", "\n"], '', $firstName);
$headerSafeLastName = str_replace(["\r", "\n"], '', $lastName);

$subject = 'New enquiry from ' . $headerSafeFirstName . ' ' . $headerSafeLastName;
$body = "Name: {$firstName} {$lastName}\n"
	. "Email: {$email}\n";
if ($company !== '') {
	$body .= "Company: {$company}\n";
}
if ($phone !== '') {
	$body .= "Phone: {$phone}\n";
}
if ($interest !== '') {
	$body .= "Interested in: {$interest}\n";
}
$body .= "Page: {$page}\n\n"
	. "Message:\n{$projectMessage}\n";

$headers = [
	'From: ' . FROM_NAME . ' <' . FROM_EMAIL . '>',
	'Reply-To: ' . $email,
	'Content-Type: text/plain; charset=UTF-8',
];

$sent = mail(RECIPIENT_EMAIL, $subject, $body, implode("\r\n", $headers));

if (!$sent) {
	fail(500, 'Something went wrong sending your message. Please try again shortly.');
}

succeed();
