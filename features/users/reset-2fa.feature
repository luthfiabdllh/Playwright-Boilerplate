@users @mfa
Feature: Resetting a user's two-factor authentication
  When a user loses their authenticator, an admin turns 2FA off for them.

  @regression
  Scenario: The user signs in without a code after an admin reset
    Given a "user" account with two-factor authentication
    And an admin is signed in
    And the admin opens the users page
    When the admin searches for the user's email
    And the admin resets the user's two-factor authentication
    Then the user signs in on their device without a two-factor code
