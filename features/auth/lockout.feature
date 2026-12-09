@auth @lockout
Feature: Account lockout
  Too many wrong passwords in a row lock the account for a while,
  even for the right password.

  @regression
  Scenario: Repeated wrong passwords lock the account
    Given a "user" account created by an admin
    And the user opens the login page
    When the user enters wrong passwords until the account is locked
    Then the user sees the login error "Too many failed sign-in attempts"
    When the user signs in with their credentials
    Then the user sees the login error "Too many failed sign-in attempts"
