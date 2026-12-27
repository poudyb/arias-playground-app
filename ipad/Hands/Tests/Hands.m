#import <XCTest/XCTest.h>
#import <objc/runtime.h>

@interface XCPointerEventPath : NSObject
- (instancetype)initForTouchAtPoint:(CGPoint)point offset:(NSTimeInterval)offset;
- (void)moveToPoint:(CGPoint)point atOffset:(NSTimeInterval)offset;
- (void)liftUpAtOffset:(NSTimeInterval)offset;
@end

@interface XCSynthesizedEventRecord : NSObject
- (instancetype)initWithName:(NSString *)name interfaceOrientation:(NSInteger)orientation;
- (void)addPointerEventPath:(XCPointerEventPath *)path;
- (BOOL)synthesizeWithError:(NSError **)error;
@end

@interface Hands : XCTestCase
@end

@implementation Hands {
  XCUIApplication *app;
  NSString *server;
}

+ (void)setUp {
  [super setUp];
  Method waitsForAnimations = class_getInstanceMethod(NSClassFromString(@"XCUIApplicationProcess"), NSSelectorFromString(@"_supportsAnimationsIdleNotifications"));
  NSAssert(waitsForAnimations, @"XCTest no longer says whether it waits for animations to end, and the games never stop moving");
  method_setImplementation(waitsForAnimations, imp_implementationWithBlock(^BOOL(id process) { return NO; }));
}

- (NSData *)send:(NSData *)body to:(NSString *)path {
  NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:[NSURL URLWithString:[server stringByAppendingString:path]]];
  request.timeoutInterval = 600;
  if (body) {
    request.HTTPMethod = @"POST";
    request.HTTPBody = body;
  }
  __block NSData *answer = nil;
  dispatch_semaphore_t done = dispatch_semaphore_create(0);
  [[NSURLSession.sharedSession dataTaskWithRequest:request completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
    answer = error ? nil : data;
    dispatch_semaphore_signal(done);
  }] resume];
  dispatch_semaphore_wait(done, DISPATCH_TIME_FOREVER);
  return answer;
}

- (XCUIApplication *)homeScreen {
  return [[XCUIApplication alloc] initWithBundleIdentifier:@"com.apple.springboard"];
}

- (NSString *)open:(NSDictionary *)order {
  app = [[XCUIApplication alloc] initWithBundleIdentifier:@"com.apple.mobilesafari"];
  [app openURL:[NSURL URLWithString:order[@"url"]]];
  return nil;
}

- (NSString *)turn:(NSDictionary *)order {
  XCUIDevice.sharedDevice.orientation = [order[@"to"] isEqualToString:@"portrait"] ? UIDeviceOrientationPortrait : UIDeviceOrientationLandscapeLeft;
  return nil;
}

- (CGPoint)onGlass:(NSArray *)point of:(NSDictionary *)order {
  double x = [point[0] doubleValue], y = [point[1] doubleValue], high = [order[@"high"] doubleValue];
  return [self isWide:order] ? CGPointMake(high - y, x) : CGPointMake(x, y);
}

- (BOOL)isWide:(NSDictionary *)order {
  return [order[@"wide"] doubleValue] > [order[@"high"] doubleValue];
}

- (NSString *)touch:(NSDictionary *)order {
  XCSynthesizedEventRecord *record = [[NSClassFromString(@"XCSynthesizedEventRecord") alloc] initWithName:@"touch" interfaceOrientation:[self isWide:order] ? UIInterfaceOrientationLandscapeRight : UIInterfaceOrientationPortrait];
  for (NSDictionary *finger in order[@"fingers"]) {
    CGPoint from = [self onGlass:finger[@"from"] of:order], to = [self onGlass:finger[@"to"] ?: finger[@"from"] of:order];
    double down = [finger[@"down"] doubleValue], up = [finger[@"up"] doubleValue];
    XCPointerEventPath *path = [[NSClassFromString(@"XCPointerEventPath") alloc] initForTouchAtPoint:from offset:down];
    if (!CGPointEqualToPoint(from, to)) {
      for (int i = 1; i <= 12; i++) {
        [path moveToPoint:CGPointMake(from.x + (to.x - from.x) * i / 12, from.y + (to.y - from.y) * i / 12) atOffset:down + (up - down - 0.05) * i / 12];
      }
    }
    [path liftUpAtOffset:up];
    [record addPointerEventPath:path];
  }
  NSError *error = nil;
  return [record synthesizeWithError:&error] ? nil : error.localizedDescription;
}

- (NSString *)reload:(NSDictionary *)order {
  return [self tapFirst:[app.buttons matchingPredicate:[NSPredicate predicateWithFormat:@"identifier CONTAINS[c] 'reload' OR label CONTAINS[c] 'reload'"]] called:@"Reload"];
}

- (NSString *)tapFirst:(XCUIElementQuery *)query called:(NSString *)name {
  XCUIElement *element = query.firstMatch;
  if (![element waitForExistenceWithTimeout:8]) return [NSString stringWithFormat:@"Safari shows no %@", name];
  [element tap];
  return nil;
}

- (NSString *)addToHomeScreen:(NSDictionary *)order {
  NSString *missing = [self tapFirst:[app.buttons matchingIdentifier:@"ShareButton"] called:@"Share button"];
  if (missing) return missing;
  XCUIElementQuery *adds = [[app descendantsMatchingType:XCUIElementTypeCell] matchingPredicate:[NSPredicate predicateWithFormat:@"label == 'Add to Home Screen'"]];
  if (![adds.firstMatch waitForExistenceWithTimeout:4]) {
    missing = [self tapFirst:[[app descendantsMatchingType:XCUIElementTypeAny] matchingIdentifier:@"View More"] called:@"View More"];
    if (missing) return missing;
  }
  missing = [self tapFirst:adds called:@"Add to Home Screen"];
  if (missing) return missing;
  XCUIElement *add = [app.buttons matchingPredicate:[NSPredicate predicateWithFormat:@"label == 'Add' AND enabled == YES"]].firstMatch;
  if (![add waitForExistenceWithTimeout:15]) return @"Safari never let the page be added";
  [NSThread sleepForTimeInterval:2];
  [add tap];
  return [add waitForNonExistenceWithTimeout:10] ? nil : @"the Add to Home Screen sheet never closed";
}

- (NSString *)openFromHomeScreen:(NSDictionary *)order {
  XCUIApplication *home = [self homeScreen];
  XCUIElement *icon = [home.icons matchingIdentifier:order[@"name"]].firstMatch;
  [NSThread sleepForTimeInterval:2];
  [XCUIDevice.sharedDevice pressButton:XCUIDeviceButtonHome];
  if (![icon waitForExistenceWithTimeout:8]) return [NSString stringWithFormat:@"the home screen has no icon named %@", order[@"name"]];
  for (int i = 0; i < 4 && !icon.hittable; i++) [home swipeLeft];
  [icon tap];
  return nil;
}

- (void)testFollowOrders {
  self.continueAfterFailure = YES;
  server = NSProcessInfo.processInfo.environment[@"PLAYROOM"];
  XCTAssertNotNil(server, @"run this through npm run check:ipad");
  NSDictionary<NSString *, NSString *(^)(NSDictionary *)> *skills = @{
    @"open": ^(NSDictionary *order) { return [self open:order]; },
    @"turn": ^(NSDictionary *order) { return [self turn:order]; },
    @"touch": ^(NSDictionary *order) { return [self touch:order]; },
    @"reload": ^(NSDictionary *order) { return [self reload:order]; },
    @"addToHomeScreen": ^(NSDictionary *order) { return [self addToHomeScreen:order]; },
    @"openFromHomeScreen": ^(NSDictionary *order) { return [self openFromHomeScreen:order]; }
  };
  while (true) {
    NSData *asked = [self send:nil to:@"/__orders/hands"];
    if (!asked) return;
    NSDictionary *order = [NSJSONSerialization JSONObjectWithData:asked options:0 error:nil];
    NSString *skill = order[@"do"];
    NSString *answerTo = [@"/__answer/" stringByAppendingString:[order[@"id"] description]];
    if ([skill isEqualToString:@"stop"]) return;
    if ([skill isEqualToString:@"look"]) {
      [self send:XCUIScreen.mainScreen.screenshot.PNGRepresentation to:answerTo];
      continue;
    }
    NSString *(^act)(NSDictionary *) = skills[skill];
    NSString *trouble = act ? act(order) : [@"the hands don't know how to " stringByAppendingString:skill];
    NSDictionary *answer = @{ @"trouble": trouble ?: @"" };
    [self send:[NSJSONSerialization dataWithJSONObject:answer options:0 error:nil] to:answerTo];
  }
}

@end
