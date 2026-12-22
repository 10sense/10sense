<?php

/* /api/tensense/account/password, included by test.php after test-session.php. */

/** A signed-in user's session and CSRF token. @return array{0: string, 1: string} */
function signIn(string $user, array $values = []): array
{
    $id = session($values + ['Username' => $user, 'last_access' => time()]);
    return [$id, browser('GET', 'session/get', $id)[1]['csrf'] ?? ''];
}

/** @return array{0: int, 1: mixed} */
function changePassword(array $signedIn, string $current, string $password, ?string $confirm = null): array
{
    [$id, $token] = $signedIn;
    $account = ['current' => $current, 'password' => $password, 'confirm' => $confirm ?? $password];
    return browser('POST', 'account/password', $id, ["X-CSRFToken: {$token}"], ['account' => $account]);
}

function hashOf(string $user): string
{
    return (string)xml("system/user[name='{$user}']/password");
}

echo "account: authentication\n";
$original = file_get_contents('/conf/config.xml');
$body = ['account' => ['current' => 'secret', 'password' => 'changed1', 'confirm' => 'changed1']];
[$id, $token] = signIn('changer');
check('no session: 401', browser('POST', 'account/password', null, [], $body)[0] == 401);
check('an API key: refused', call('POST', 'account/password', 'admin', $body)[0] == 400);
check('POST only', browser('GET', 'account/password', $id)[0] == 405);
check('no CSRF token: 403', browser('POST', 'account/password', $id, [], $body)[0] == 403);
check('a wrong CSRF token: 403', browser('POST', 'account/password', $id, ['X-CSRFToken: wrong'], $body)[0] == 403);
$expired = session(['Username' => 'changer', 'last_access' => time() - 14401,
    '$PHALCON/CSRF$' => 't0ken', '$PHALCON/CSRF/KEY$' => 'k3y']);
check('an expired session: 401', changePassword([$expired, 't0ken'], 'secret', 'changed1')[0] == 401);
check('without the privilege of the legacy page: 403', changePassword(signIn('outsider'), 'secret', 'changed1')[0] == 403);
check('none of them saves', file_get_contents('/conf/config.xml') === $original);

echo "account: checks\n";
$changer = signIn('changer');
[$status, $result] = changePassword($changer, 'wrong', 'changed1');
check('a wrong current password', $status == 200 && isset($result['validations']['account.current']), [$status, $result]);
[, $result] = changePassword($changer, '', '');
check('empty fields', isset($result['validations']['account.current'], $result['validations']['account.password']), $result);
[, $result] = changePassword($changer, 'secret', 'changed1', 'changed2');
check('a confirmation that differs', isset($result['validations']['account.confirm']), $result);
[, $result] = changePassword(signIn('readonly'), 'secret', 'changed1');
check('a read only user is told', ($result['result'] ?? null) === 'failed' && !empty($result['message']), $result);
[, $result] = changePassword(signIn('ldapuser', ['user_shouldChangePassword' => true]), 'secret', 'changed1');
check('a user that is not local', ($result['result'] ?? null) === 'failed' && !empty($result['message']), $result);
[, $result] = changePassword(signIn('changer'), 'secret', "changed1\nmore");
check('a line break', isset($result['validations']['account.password']), $result);
check('none of them saves', file_get_contents('/conf/config.xml') === $original);

$policy = str_replace(
    '<webgui>',
    '<webgui><enable_password_policy_constraints>1</enable_password_policy_constraints>' .
        '<password_policy_length>12</password_policy_length>',
    $original
);
file_put_contents('/conf/config.xml', $policy);
[, $result] = changePassword(signIn('changer'), 'secret', 'short');
check('the password policy applies', isset($result['validations']['account.password']), $result);
check('and nothing is saved', hashOf('changer') === (string)simplexml_load_string($original)->xpath("system/user[name='changer']/password")[0]);
file_put_contents('/conf/config.xml', $original);

echo "account: change\n";
$forced = signIn('changer', ['user_shouldChangePassword' => true]);
forgetCommands();
[$status, $result] = changePassword($forced, 'secret', 'changed1');
check('saved', $status == 200 && ($result['result'] ?? null) === 'saved', [$status, $result]);
check('the new password verifies', password_verify('changed1', hashOf('changer')));
check('its time is kept', (float)xml("system/user[name='changer']/pwd_changed_at") > time() - 60);
check('other users keep theirs', password_verify('secret', hashOf('admin')));
$run = commands();
check('the system account follows', count(preg_grep('/^auth sync user .*changer/', $run)) === 1, $run);
$stored = sessionData($forced[0]);
check('the change is no longer required', empty($stored['user_shouldChangePassword']), $stored);

/* the hashes of the password policy's compliance mode are made by openssl */
file_put_contents('/conf/config.xml', str_replace(
    '<webgui>',
    '<webgui><enable_password_policy_constraints>1</enable_password_policy_constraints>' .
        '<password_policy_compliance>1</password_policy_compliance>',
    $original
));
[, $result] = changePassword(signIn('changer'), 'secret', 'changed1');
check('compliance mode: a SHA-512 hash', strpos(hashOf('changer'), '$6$') === 0, $result);
$kept = hashOf('changer');
[, $result] = changePassword(signIn('changer'), 'changed1', str_repeat('a', 300));
check('compliance mode: openssl would cut it off', isset($result['validations']['account.password']), $result);
check('so it is not saved', hashOf('changer') === $kept);
file_put_contents('/conf/config.xml', $original);
