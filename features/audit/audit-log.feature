@audit
Feature: Audit log
  Security-relevant actions are recorded and can be searched by admins.

  Background:
    Given an admin is signed in

  @regression
  Scenario: A role change is recorded for the user
    Given a "user" account created by an admin
    And the admin opens the users page
    When the admin searches for the user's email
    And the admin changes the user's role to "Moderator"
    And the admin opens the audit log for the user
    Then the audit log shows "users.user-role-changed"
    And the audit log shows "users.user-created"

  @regression
  Scenario: Filtering by action
    Given a "user" account created by an admin
    When the admin opens the audit log for the user, filtered by "auth.login-succeeded"
    Then every entry shown is "auth.login-succeeded"

  @regression @slow
  Scenario: Older entries load on demand
    Given a "user" account that signed in 30 times
    When the admin opens the audit log for the user
    Then 25 entries are shown
    When the admin loads more entries
    Then more than 25 entries are shown
