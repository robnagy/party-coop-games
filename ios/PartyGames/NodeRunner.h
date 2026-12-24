#import <Foundation/Foundation.h>

@interface NodeRunner : NSObject
/// Runs Node with this script on its own thread. Node can only be started once in an app.
+ (void)startScript:(NSString *)path;
@end
