@rbac
Feature: Role-based access
  What each role may open and do. The UI hides what a role cannot use;
  the BFF refuses it anyway.

  @regression
  Scenario Outline: Pages available to the <role> role
    Given a "<role>" account created by an admin
    And the user is signed in
    When the user opens the users page
    Then the users page is <users>
    When the user opens the audit log
    Then the audit log is <audit>
    And the sidebar <sidebar>

    Examples:
      | role      | users     | audit     | sidebar                                  |
      | admin     | available | available | shows "Customers" and "Audit log"        |
      | moderator | available | denied    | shows "Customers" but not "Audit log"    |
      | user      | denied    | denied    | shows neither "Customers" nor "Audit log" |

  @regression
  Scenario: A moderator can edit users but not create, invite or delete them
    Given a "user" account created by an admin
    And a "moderator" account that is signed in
    When the moderator opens the users page and searches for the user's email
    Then the "Invite" and "Add User" buttons are hidden
    And the row actions are "Edit" and "Reset 2FA" only

  @regression @smoke
  Scenario: The BFF refuses user management to a regular user
    Given a "user" account created by an admin
    And the user is signed in
    Then the users API answers 403 to the user
