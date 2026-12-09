@auth @login
Feature: Login
  Users sign in with email and password; failures are explained on the form.

  @smoke
  Scenario: Successful login with valid credentials
    Given the user opens the login page
    When the user signs in with the admin credentials
    Then the user is on the dashboard

  @regression
  Scenario: Returning to the requested page after login
    Given the user opens the login page to continue to "/users"
    When the user signs in with the admin credentials
    Then the user is on "/users"

  @regression
  Scenario: Failed login with unknown credentials
    Given the user opens the login page
    When the user signs in with an unknown email
    Then the user sees the login error "Invalid email or password"

  @regression
  Scenario: Required fields
    Given the user opens the login page
    When the user submits the login form empty
    Then the user sees required field validation messages

  @smoke
  Scenario: Signing out
    Given the user is signed in as the admin
    When the user signs out
    Then the user can no longer open the dashboard
