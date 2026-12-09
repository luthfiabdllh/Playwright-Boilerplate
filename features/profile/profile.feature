@profile
Feature: Profile
  Signed-in users manage their own personal information.

  Background:
    Given a "user" account created by an admin
    And the user is signed in
    And the user opens their profile

  @regression
  Scenario: Changing the display name
    When the user changes their name
    Then the new name is kept after a reload

  @regression
  Scenario: The email address cannot be changed
    Then the profile shows the user's email address as read-only
