/**
 * (c) 2016 Tieto Finland Oy
 * Licensed under the MIT license.
 */
'use strict';

/**
 * @ngdoc directive
 * @name dashboard.imgViewer:imgViewer
 * @description
 * # imgViewer
 */
var app = angular.module('dashboard');
app.directive('dbImgviewer', function () {

    var controller = ['$log', '$q', '$http', '$scope', function ($log, $q, $http, $scope) {
        $log.debug("dbImgviewer.controller");
        var self = this;
        self.pages = [];
        self.loadingImg = false;
        self.currPage = 0;
        self.pageData = {};
        self.zoomLvl = 100;
        self.imgZoomMax = 1000;
        self.imgZoomMin = 1;
        self.zoomStep = 10;
        $scope.higherresolution = { value: false };
        self.resolutionChanged = false;

        self.imgEvent = function (data) {
            $log.debug("dbImgviewer.imgEvent: result=" + data.status);
            self.imgLoading = data.status;
        };

        function ImgPage(aBaseUrl, aPageNum) {
            var self = this;
            self.pageUrl = aBaseUrl.replace("page=1", "page=" + aPageNum);
            self.pageNum = aPageNum;
            self.obj = null;// Backend response key 'objects'
        }

        function validateScopeFile(aSf) {
            var res = angular.isObject(aSf) && angular.isString(aSf.title) && angular.isString(aSf.link) && angular.isNumber(aSf.publicity) && angular.isNumber(aSf.pageCount) && (0 < aSf.pageCount);
            if (!res) {
                $log.error("dbImgviewer.validateScopeFile", arguments);
            } else {
                $log.debug("dbImgviewer.validateScopeFile", arguments);
            }
            return res;
        }

        function updateModel() {
            // $log.debug("dbImgviewer.updateModel");
            self.pages = [];
            self.pageData = {};

            if (validateScopeFile(self.fileConf)) {
                self.currPage = self.fileConf.pageCount ? 1 : 0;
                for (var i = 1; i <= self.fileConf.pageCount; i++) {
                    self.pages.push(new ImgPage(self.fileConf.link, i));
                }
            }
            $log.debug("dbImgviewer.updateModel: pages " + self.pages.length);
            self.pageChanged(1);
        }

        function getFile(aUrl) {
            $log.debug("dbImgviewer.getFile: " + aUrl);
            var d = $q.defer();

            if (!angular.isString(aUrl) || !aUrl.length) {
                d.reject('dbImgviewer.getFile: bad url');
            } else {
                $http({
                    method: 'GET',
                    cache: true,
                    url: aUrl
                }).then(function (response) {
                    $log.debug("dbImgviewer.getFile: done");
                    d.resolve(response.data);
                }, function (error) {
                    $log.error("mgViewer.getFile: error=", arguments);
                    d.reject(error);
                });
            }

            return d.promise;
        }

        function validatePageResponse(aPage, aResp) {
            /* Expected response structure
            {
              "meta": {},
              "objects": {
                "fileContents": "iVBORw0KGgoAAAANSUhEUgAAAxkAAARjCAIAAACMn36BAAAJNm…”
                "contentType": "image/png",
                "fileDownloadName": ""
              ]
            }
            */

            aPage.obj = null;
            if (angular.isObject(aResp.objects) && angular.isString(aResp.objects.fileContents) && aResp.objects.fileContents.length && angular.isString(aResp.objects.contentType) && aResp.objects.contentType.length) {
                aPage.obj = aResp.objects;
            } else {
                $log.error("dbImgviewer.validatePageResponse: response rejected, invalid structure");
            }
        }

        self.pageChanged = function (page) {
            $log.debug("dbImgviewer.pageChanged: " + page + " $scope.higherresolution.value " + $scope.higherresolution.value );

            if (!angular.isNumber(page) || (page < 1) || (page > self.pages.length)) {
                $log.log("dbImgviewer.pageChanged: bad argument, ignored");
                return;
            }

            self.currPage = page;
            self.pageData = self.pages[page - 1];
            var p = self.pageData;

            if (angular.isObject(p) && (!angular.isObject(p.obj) || !angular.isString(p.obj.fileContents) || !p.obj.fileContents.length) || this.resolutionChanged) {
                var pageUrlHighRes = "";
                if ($scope.higherresolution.value) {
                    $log.log("dbImgviewer.highResolution: KORKEA $scope.higherresolution " + $scope.higherresolution);
                    pageUrlHighRes = p.pageUrl.replace("res=false", "res=high");
                }
                else {
                    $log.log("dbImgviewer.highResolution: NORMAALI $scope.higherresolution " + $scope.higherresolution);
                    pageUrlHighRes = p.pageUrl.replace("res=high", "res=false");
                }
                self.loadingImg = true;
                getFile(pageUrlHighRes).then(function (response) {
                    p.pageUrl = pageUrlHighRes;
                    validatePageResponse(p, response);
                }, function (error) {
                    $log.error("dbImgviewer.pageChanged: error=" + JSON.stringify(error));
                }).finally(function () {
                    self.loadingImg = false;
                });
            }
        };

        // aInc: true if zoom level should be decreased i.e. zoomed in
        self.imgZoom = function (aInc) {
            var tmp = aInc ? self.zoomLvl - self.zoomStep : self.zoomLvl + self.zoomStep;
            if (tmp <= self.imgZoomMax && tmp >= self.imgZoomMin) {
                self.zoomLvl = tmp;
            }
        };

        //higherResolution picture wanted
        self.highResolution = function (page) {
            $log.debug("dbImgviewer.highResolution: " + page + " $scope.higherresolution.value " + $scope.higherresolution.value);

            if (!angular.isNumber(page) || (page < 1) || (page > self.pages.length)) {
                $log.log("dbImgviewer.highResolution: bad argument, ignored");
                return;
            }

            self.currPage = page;
            self.pageData = self.pages[page - 1];
            var p = self.pageData;

            if (angular.isObject(p)) {
                var pageUrlHighRes = "";
                if ($scope.higherresolution.value) {
                    $log.log("dbImgviewer.highResolution: KORKEA $scope.higherresolution " + $scope.higherresolution);
                    pageUrlHighRes = p.pageUrl.replace("res=false", "res=high");
                    this.resolutionChanged = true;
                }
                else {
                    $log.log("dbImgviewer.highResolution: NORMAALI $scope.higherresolution " + $scope.higherresolution);
                    pageUrlHighRes = p.pageUrl.replace("res=high", "res=false");
                    this.resolutionChanged = true;
                }
                self.loadingImg = true;
                $log.debug("dbImgviewer.highResolution, new url: " + pageUrlHighRes);
                getFile(pageUrlHighRes).then(function (response) {
                    p.pageUrl = pageUrlHighRes;
                    validatePageResponse(p, response);
                }, function (error) {
                    $log.error("dbImgviewer.highResolution: error=" + JSON.stringify(error));
                }).finally(function () {
                    self.loadingImg = false;
                });
            }
        };
        /*function highResolution() {
            $log.debug("dbImgviewer.highResution: " + aUrl);
            var d = $q.defer();

            if (!angular.isString(aUrl) || !aUrl.length) {
                d.reject('dbImgviewer.getFile: bad url');
            } else {
                $http({
                    method: 'GET',
                    cache: true,
                    url: aUrl
                }).then(function (response) {
                    $log.debug("dbImgviewer.getFile: done");
                    d.resolve(response.data);
                }, function (error) {
                    $log.error("mgViewer.getFile: error=", arguments);
                    d.reject(error);
                });
            }

            return d.promise;
        }*/

        $scope.$watch(function () {
            return self.fileConf;
        }, function () {
            $log.debug("dbImgviewer.watch: arg changed: ", arguments);
            updateModel();
        });
    }];

    return {
        scope: true,
        bindToController: {
            // Expected fileConf:
            // {
            //     title
            //     link
            //     publicity
            //     pageCount
            // }
            fileConf: '='
        },
        controller: controller,
        controllerAs: "c",
        templateUrl: 'views/imgviewer.directive.html',
        restrict: 'E',
        replace: 'true'
    };
});
