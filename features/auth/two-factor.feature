@auth @mfa
Feature: Two-factor authentication at sign-in
  Accounts with 2FA confirm the password with a code from an authenticator
  app, or with one of their single-use recovery codes.

  @smoke
  Scenario: Signing in with an authenticator code
    Given a "user" account with two-factor authentication
    And the user opens the login page
    When the user signs in with their credentials
    Then the user is asked for a two-factor code
    When the user enters a code from their authenticator
    Then the user is on the dashboard

  @regression
  Scenario: Signing in with a recovery code
    Given a "user" account with two-factor authentication
    And the user opens the login page
    When the user signs in with their credentials
    And the user enters one of their recovery codes
    Then the user is on the dashboard

  @regression
  Scenario: A wrong code is refused with the attempts left
    Given a "user" account with two-factor authentication
    And the user opens the login page
    When the user signs in with their credentials
    And the user enters a wrong two-factor code
    Then the user sees the two-factor error "The code is incorrect"
    And the error tells how many attempts are left

  @regression
  Scenario: A remembered device is not asked for a code again
    Given a "user" account with two-factor authentication
    And the user opens the login page
    When the user signs in with their credentials
    And the user enters a code from their authenticator and remembers this device
    Then the user is on the dashboard
    When the user signs out
    And the user opens the login page
    And the user signs in with their credentials
    Then the user is on the dashboard

  @regression @mfa-required
  Scenario: A role that requires 2FA sets it up at the first sign-in
    Given an account whose role requires two-factor authentication
    And the user opens the login page
    When the user signs in with their credentials
    Then the user is asked to set up two-factor authentication
    When the user sets up two-factor authentication with their authenticator
    Then the user sees their recovery codes
    When the user confirms they saved the recovery codes
    Then the user is on the dashboard
