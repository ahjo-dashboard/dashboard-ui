/**
 * (c) 2016 Tieto Finland Oy
 * Licensed under the MIT license.
 */
'use strict';

describe('Controller: menuCtrl', function () {

  beforeEach(module('dashboard'));

  var test;
  var scope;

  beforeEach(inject(function ($controller, $rootScope, $q, $httpBackend) {

    scope = $rootScope.$new();

    $httpBackend.whenGET('loc/lang-fi.json').respond(200, {});

    var meetingsPromise = $q.when({
      objects: []
    });

    var signingPromise = $q.when([]);

    var AhjoMeetingsSrvMock = {
      getMeetings: function () {
        return meetingsPromise;
      }
    };

    var SigningOpenApiMock = {
      query: function (successCallback) {
        var response = [];

        response.$promise = signingPromise;

        signingPromise.then(function () {
          if (successCallback) {
            successCallback();
          }
        });

        return response;
      }
    };

    test = $controller('menuCtrl', {
      $scope: scope,
      AhjoMeetingsSrv: AhjoMeetingsSrvMock,
      SigningOpenApi: SigningOpenApiMock
    });

    scope.$digest();
  }));

  it('should create the controller', function () {
    expect(test).toBeDefined();
  });

});
