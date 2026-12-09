@users @concurrency
Feature: Concurrent edits
  Saving over someone else's newer change is refused instead of overwriting it.

  @regression
  Scenario: The second of two concurrent edits is refused
    Given a "user" account created by an admin
    And an admin is signed in
    And the admin has the users page open in two tabs
    When the admin opens the user's edit dialog in the first tab
    And the user's role is changed to "Moderator" in the second tab
    And the admin sets the status to "Inactive" in the first tab and saves
    Then the first tab says the user was changed by someone else
    And the user is listed as "Moderator" and "Active"
