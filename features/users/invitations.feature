@users @invitations @email
Feature: Invitations
  Admins invite people by email; the invitee chooses a name and password.

  Background:
    Given an admin is signed in
    And the admin opens the users page

  @smoke
  Scenario: An invited person joins with the invited role
    When the admin invites a new "Moderator"
    Then the invitation is listed as open
    When the invitee accepts the invitation from their email
    And the invitee signs in
    Then the invitee has the role "moderator"

  @regression
  Scenario: A revoked invitation cannot be used
    When the admin invites a new "User"
    And the admin revokes the invitation
    Then the invitation link no longer creates an account
