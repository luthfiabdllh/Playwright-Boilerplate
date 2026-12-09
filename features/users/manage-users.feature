@users
Feature: Managing users
  Admins create, edit, deactivate and delete accounts.

  Background:
    Given an admin is signed in
    And the admin opens the users page

  @smoke @email
  Scenario: Creating a user sends them an email to set their password
    When the admin creates a "Moderator" user
    Then the new user is listed as "Moderator" and "Active"
    And the new user receives an email to set their password

  @regression
  Scenario: Finding a user by email
    Given a "user" account created by an admin
    When the admin searches for the user's email
    Then only that user is listed

  @regression
  Scenario: Changing a user's role
    Given a "user" account created by an admin
    When the admin searches for the user's email
    And the admin changes the user's role to "Moderator"
    Then the user is listed as "Moderator" and "Active"

  @regression
  Scenario: A deactivated user cannot sign in
    Given a "user" account created by an admin
    When the admin searches for the user's email
    And the admin changes the user's status to "Inactive"
    Then the user is listed as "User" and "Inactive"
    And the user cannot sign in: "This account has been deactivated"

  @regression
  Scenario: A deleted user disappears and cannot sign in
    Given a "user" account created by an admin
    When the admin searches for the user's email
    And the admin deletes the user
    Then the user is no longer listed
    And the user cannot sign in: "Invalid email or password"
