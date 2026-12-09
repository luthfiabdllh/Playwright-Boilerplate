@profile @security
Feature: Account security
  The Security card on the profile manages two-factor authentication;
  changing the password ends every other session.

  @regression @mfa
  Scenario: Turning on two-factor authentication from the profile
    Given a "user" account created by an admin
    And the user is signed in
    And the user opens their profile
    When the user turns on two-factor authentication
    Then the user sees their recovery codes
    And two-factor authentication is "On"
    When the user signs out
    And the user opens the login page
    And the user signs in with their credentials
    Then the user is asked for a two-factor code

  @regression @mfa
  Scenario: Turning off two-factor authentication
    Given a "user" account with two-factor authentication
    And the user is signed in
    And the user opens their profile
    When the user turns off two-factor authentication
    Then two-factor authentication is "Off"

  @regression
  Scenario: Changing the password signs out other devices
    Given a "user" account created by an admin
    And the user is signed in
    And the user is also signed in on another device
    And the user opens their profile
    When the user changes their password
    Then the other device is signed out
    And the user is still signed in
