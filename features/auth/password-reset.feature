@auth @password-reset @email
Feature: Password reset
  Users who forgot their password set a new one from an emailed link.

  @regression
  Scenario: Resetting a forgotten password
    Given a "user" account created by an admin
    When the user requests a password reset
    And the user sets a new password from the reset email
    Then the user cannot sign in with the old password
    And the user can sign in with the new password

  @regression
  Scenario: The answer does not reveal whether an account exists
    When someone requests a password reset for an unknown email
    Then they see the same confirmation as for a real account
