@auth @registration @email
Feature: Self sign-up
  When REGISTRATION_MODE=open, visitors create an account and confirm
  their email address before the first sign-in.

  @regression
  Scenario: Signing up and confirming the email address
    Given a visitor with new account details
    When the visitor signs up
    Then the visitor cannot sign in before confirming their email
    When the visitor opens the confirmation link from their email
    Then the email address is confirmed
    When the user opens the login page
    And the user signs in with their credentials
    Then the user is on the dashboard
